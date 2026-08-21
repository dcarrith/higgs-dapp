import { describe, it, expect, vi, afterEach } from 'vitest';
import { 
  isImageGenerationRequest, extractImagePrompt, queryComfyUiImageGeneration, 
  queryQuarkyFactCheck, fetchAvailableLlmModels, calculateBackoffDelay, 
  retryQuarkyQueueJob, getQuarkyQueue, clearQuarkyQueue,
  matchQuarkyProfile, sanitizeSamplingParams, resolveQuarkyInferenceParams,
  saveQuarkyProfiles, QUARKY_PROFILES_STORAGE_KEY
} from './quarkyFactCheckService';

describe('Quarky AI & ComfyUI Image Generation Service', () => {
  it('correctly identifies image generation requests via phrases and shortcut acronyms', () => {
    expect(isImageGenerationRequest('@quarky generate an image of a quantum computer')).toBe(true);
    expect(isImageGenerationRequest('@quarky gai bot "Lovers of lost souls"')).toBe(true);
    expect(isImageGenerationRequest('@quarky gai Lovers of lost souls')).toBe(true);
    expect(isImageGenerationRequest('@quarky txt2img cyberpunk neon')).toBe(true);
    expect(isImageGenerationRequest('@quarky img a galaxy in a bottle')).toBe(true);
    expect(isImageGenerationRequest('@quarky what is the capital of France?')).toBe(false);
  });

  it('extracts clean image prompt from user message with quoted strings & shortcuts without truncating internal apostrophes or long prompts', () => {
    const longPrompt = "is this evidence of a fire that didn't stop burning until everything turned to ash and quantum energy filled the void across all dimensions";
    expect(extractImagePrompt(`@quarky gai bot "${longPrompt}"`)).toBe(longPrompt);
    expect(extractImagePrompt('@quarky gai bot "Lovers of lost souls"')).toBe('Lovers of lost souls');
    expect(extractImagePrompt('@quarky gai Lovers of lost souls')).toBe('Lovers of lost souls');
    expect(extractImagePrompt('@quarky generate an image of a cyan galaxy')).toBe('a cyan galaxy');
    expect(extractImagePrompt('@quarky draw a quantum entanglement mesh')).toBe('a quantum entanglement mesh');
  });

  it('routes image requests to ComfyUI and returns formatted image markdown response', async () => {
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/object_info')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ CheckpointLoaderSimple: { input: { required: { ckpt_name: [["flux2-klein-9b.safetensors"]] } } } })
        });
      }
      if (url.includes('/prompt')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prompt_id: 'test_prompt_123' })
        });
      }
      if (url.includes('/history')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            test_prompt_123: {
              outputs: {
                "9": { images: [{ filename: "Quarky_ComfyUI_00001_.png", subfolder: "" }] }
              }
            }
          })
        });
      }
      if (url.includes('/view')) {
        const dummyBlob = new Blob(['dummy_image_data'], { type: 'image/png' });
        return Promise.resolve({
          ok: true,
          blob: () => Promise.resolve(dummyBlob)
        });
      }
      return Promise.resolve({ ok: false });
    });

    const response = await queryComfyUiImageGeneration({
      prompt: '@quarky draw a futuristic Chia DataLayer node',
      comfyUiEndpoint: 'http://quarky.higgs.global:8188'
    });

    expect(response).toContain('Here is your generated image for:');
    expect(response).toContain('![Generated Image]');
  });

  it('queryQuarkyFactCheck handles image generation requests end-to-end', async () => {
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/object_info')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ CheckpointLoaderSimple: { input: { required: { ckpt_name: [["flux2-klein-9b.safetensors"]] } } } })
        });
      }
      if (url.includes('/prompt')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prompt_id: 'test_prompt_456' })
        });
      }
      if (url.includes('/history')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            test_prompt_456: {
              outputs: {
                "9": { images: [{ filename: "Quarky_ComfyUI_00001_.png", subfolder: "" }] }
              }
            }
          })
        });
      }
      if (url.includes('/view')) {
        const dummyBlob = new Blob(['dummy_image_data'], { type: 'image/png' });
        return Promise.resolve({
          ok: true,
          blob: () => Promise.resolve(dummyBlob)
        });
      }
      return Promise.resolve({ ok: false });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: '@quarky generate an image of a quantum hologram',
      postAuthor: '@DrQuantum',
      comfyUiEndpoint: 'http://quarky.higgs.global:8188'
    });

    expect(reply).toContain('Here is your generated image for:');
    expect(reply).toContain('![Generated Image]');
  });

  it('immediately captures ComfyUI node execution errors and returns clear diagnostic output', async () => {
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/object_info')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ CheckpointLoaderSimple: { input: { required: { ckpt_name: [["flux2-klein-9b.safetensors"]] } } } })
        });
      }
      if (url.includes('/prompt')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prompt_id: 'err_prompt_789' })
        });
      }
      if (url.includes('/history')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            err_prompt_789: {
              status: {
                status_str: 'error',
                messages: [
                  ['Execution error', { node_id: '65', node_type: 'VAEDecode', exception_message: 'Given groups=1, weight of size [512, 16, 3, 3], expected input[1, 128, 64, 64] to have 16 channels, but got 128 channels instead' }]
                ]
              }
            }
          })
        });
      }
      return Promise.resolve({ ok: false });
    });

    const response = await queryComfyUiImageGeneration({
      prompt: '@quarky generate a quantum galaxy',
      comfyUiEndpoint: 'http://quarky.higgs.global:8188'
    });

    expect(response).toContain('ComfyUI Job Execution Error');
    expect(response).toContain('Given groups=1, weight of size [512, 16, 3, 3]');
  }, 20000);

  it('respects Admin-configured primary workflow selection and priority ordering', async () => {
    let submittedPromptBody = null;
    global.fetch = vi.fn().mockImplementation((url, opts) => {
      if (url.includes('/object_info')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ CheckpointLoaderSimple: { input: { required: { ckpt_name: [["flux2-klein-9b.safetensors"]] } } } })
        });
      }
      if (url.includes('/prompt')) {
        submittedPromptBody = JSON.parse(opts.body);
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prompt_id: 'admin_prompt_999' })
        });
      }
      if (url.includes('/history')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            admin_prompt_999: {
              outputs: { "10": { images: [{ filename: "qwen_output.png", subfolder: "" }] } }
            }
          })
        });
      }
      if (url.includes('/view')) {
        return Promise.resolve({
          ok: true,
          blob: () => Promise.resolve(new Blob(['data'], { type: 'image/png' }))
        });
      }
      return Promise.resolve({ ok: false });
    });

    const response = await queryComfyUiImageGeneration({
      prompt: '@quarky generate a Qwen masterpiece',
      comfyUiEndpoint: 'http://quarky.higgs.global:8188',
      workflowConfig: {
        primaryTxt2ImgWorkflow: 'qwen_image',
        primaryImg2ImgWorkflow: 'qwen_image',
        workflowFallbackPriority: ['qwen_image', 'flux2_klein', 'z_image_turbo', 'standard_checkpoint'],
        enableWorkflowFallback: true
      }
    });

    expect(response).toContain('Here is your generated image for:');
    // Verify that the submitted prompt used qwen_image unet node "14"
    expect(submittedPromptBody.prompt["14"]).toBeDefined();
    expect(submittedPromptBody.prompt["14"].inputs.unet_name).toBe("qwen_image_fp8_e4m3fn.safetensors");
  });

  it('answers scientific physics inquiries about the Higgs field with substantive, articulate explanations', async () => {
    global.fetch = vi.fn().mockImplementation(() => Promise.reject(new Error('Endpoint offline')));

    const reply = await queryQuarkyFactCheck({
      postContent: '@quarky what is the the higgs field?',
      postAuthor: 'Researcher_Quantum',
      enableSimulatedFallback: true,
      maxRetries: 0,
      baseRetryDelayMs: 0
    });

    expect(reply).toContain('Higgs field');
    expect(reply).toContain('Brout-Englert-Higgs');
    expect(reply).toContain('invariant rest mass');
    expect(reply).toContain('- @quarky');
  });

  it('answers comparative questions on Higgs field vs emergent gravity with typo tolerance', async () => {
    global.fetch = vi.fn().mockImplementation(() => Promise.reject(new Error('Endpoint offline')));

    const reply = await queryQuarkyFactCheck({
      postContent: '@quarky what is the difference between the hHggs field and emergent gravity?',
      postAuthor: 'QuantumPhysicist',
      enableSimulatedFallback: true,
      maxRetries: 0,
      baseRetryDelayMs: 0
    });

    expect(reply).toContain('Higgs Field (Mass Generation)');
    expect(reply).toContain('Emergent Gravity (Thermodynamic Spacetime)');
    expect(reply).toContain('Brout-Englert-Higgs');
    expect(reply).toContain('Erik Verlinde');
    expect(reply).toContain('- @quarky');
  });

  it('includes standard negative prompts in ComfyUI image generation payloads', async () => {
    let capturedPayload = null;
    global.fetch = vi.fn().mockImplementation((url, opts) => {
      if (url.includes('/object_info')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ CheckpointLoaderSimple: { input: { required: { ckpt_name: [["flux2-klein-9b.safetensors"]] } } } })
        });
      }
      if (url.includes('/prompt')) {
        capturedPayload = JSON.parse(opts.body);
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prompt_id: 'test_prompt_neg_123' })
        });
      }
      if (url.includes('/history')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            test_prompt_neg_123: {
              outputs: {
                "9": { images: [{ filename: "neg_test.png", subfolder: "" }] }
              }
            }
          })
        });
      }
      if (url.includes('/view')) {
        return Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['dummy'])) });
      }
      return Promise.resolve({ ok: false });
    });

    await queryComfyUiImageGeneration({
      prompt: '@quarky generate a high resolution landscape',
      comfyUiEndpoint: 'http://quarky.higgs.global:8188'
    });

    expect(capturedPayload).not.toBeNull();
    const promptNodes = capturedPayload.prompt;
    // Find node with class_type CLIPTextEncode that contains negative prompt text
    const textEncodeNodes = Object.values(promptNodes).filter(n => n.class_type === 'CLIPTextEncode');
    const negativeNode = textEncodeNodes.find(n => n.inputs.text && n.inputs.text.includes('deformed, bad anatomy:1.4'));
    expect(negativeNode).toBeDefined();
    expect(negativeNode.inputs.text).toContain('deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated');
  });

  it('fetchAvailableLlmModels parses OpenAI and Ollama formatted model lists', async () => {
    // 1. Test OpenAI format
    global.fetch = vi.fn().mockImplementationOnce(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        data: [
          { id: 'qwen2.5-27b-instruct', object: 'model' },
          { id: 'mistral-large', object: 'model' }
        ]
      })
    }));

    const openAiModels = await fetchAvailableLlmModels('http://quarky.higgs.global:1234/v1/chat/completions');
    expect(openAiModels).toEqual(['qwen2.5-27b-instruct', 'mistral-large']);

    // 2. Test Ollama format
    global.fetch = vi.fn().mockImplementationOnce(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        models: [
          { name: 'qwen2.5:27b', size: 15000000000 }
        ]
      })
    }));

    const ollamaModels = await fetchAvailableLlmModels('http://quarky.higgs.global:11434/v1/chat/completions');
    expect(ollamaModels).toEqual(['qwen2.5:27b']);
  });

  it('queryQuarkyFactCheck queries configured LLM endpoint with specified model and returns live inference response', async () => {
    let capturedBody = null;
    let capturedHeaders = null;

    global.fetch = vi.fn().mockImplementation((url, opts) => {
      capturedHeaders = opts.headers;
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          choices: [
            {
              message: {
                content: 'The Higgs field gives mass to fundamental fermions and gauge bosons via electroweak symmetry breaking, while gravitons mediate the gravitational interaction as hypothetical spin-2 massless bosons. - @quarky'
              }
            }
          ]
        })
      });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: 'What is the difference between the Higgs field and gravitons?',
      postAuthor: '@QuantumPhysicist',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      model: 'qwen2.5-27b-instruct',
      token: 'sk-quarky-secret-key'
    });

    expect(capturedBody).not.toBeNull();
    expect(capturedBody.model).toBe('qwen2.5-27b-instruct');
    expect(capturedHeaders.Authorization).toBe('Bearer sk-quarky-secret-key');
    expect(reply).toContain('gravitons mediate the gravitational interaction');
    expect(reply).toContain('- @quarky');
  });

  it('queryQuarkyFactCheck supports native LM Studio REST API /api/v1/chat format', async () => {
    let capturedUrl = null;
    let capturedBody = null;

    global.fetch = vi.fn().mockImplementation((url, opts) => {
      capturedUrl = url;
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          output: 'Emergent gravity is an entropic macroscopic manifestation of underlying quantum information. - @quarky'
        })
      });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: 'What is emergent gravity?',
      postAuthor: '@QuantumPhysicist',
      endpoint: 'http://quarky.higgs.global:1234/api/v1/chat',
      model: 'qwen2.5-27b-instruct'
    });

    expect(capturedUrl).toMatch(/(quarky-api\/api\/v1\/chat|1234\/api\/v1\/chat)/);
    expect(capturedBody.input).toContain('What is emergent gravity?');
    expect(reply).toContain('Emergent gravity is an entropic macroscopic manifestation');
  });

  it('queryQuarkyFactCheck returns authentication notice when LM Studio returns 401 unauthorized', async () => {
    global.fetch = vi.fn().mockImplementation(() => Promise.resolve({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: () => Promise.resolve(JSON.stringify({
        error: { message: 'An LM Studio API token is required to make requests to this server' }
      }))
    }));

    const reply = await queryQuarkyFactCheck({
      postContent: 'What is emergent gravity?',
      postAuthor: '@QuantumPhysicist',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      maxRetries: 3
    });

    expect(reply).toContain('Quarky Authentication Notice');
    expect(reply).toContain('LM Studio API token');
  });

  it('calculateBackoffDelay computes exponential growth within max delay and adds jitter', () => {
    const delay0 = calculateBackoffDelay(0, 1000, 16000, 2, 200);
    expect(delay0).toBeGreaterThanOrEqual(1000);
    expect(delay0).toBeLessThanOrEqual(1200);

    const delay1 = calculateBackoffDelay(1, 1000, 16000, 2, 200);
    expect(delay1).toBeGreaterThanOrEqual(2000);
    expect(delay1).toBeLessThanOrEqual(2200);

    const delay2 = calculateBackoffDelay(2, 1000, 16000, 2, 200);
    expect(delay2).toBeGreaterThanOrEqual(4000);
    expect(delay2).toBeLessThanOrEqual(4200);

    const delayCap = calculateBackoffDelay(10, 1000, 16000, 2, 200);
    expect(delayCap).toBe(16000);
  });

  it('queryQuarkyFactCheck queues request, retries with backoff on network failure, and succeeds on retry', async () => {
    let callCount = 0;
    const progressUpdates = [];

    global.fetch = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount <= 3) {
        return Promise.reject(new TypeError('Failed to fetch (LM Studio connection timeout)'));
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          choices: [{ message: { content: 'Gravitational wave strain detected and verified on-chain. - @quarky' } }]
        })
      });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: 'Is gravitational wave strain detected?',
      postAuthor: '@LIGO_Observer',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      model: 'qwen2.5-27b-instruct',
      maxRetries: 2,
      baseRetryDelayMs: 10,
      onProgress: (msg) => progressUpdates.push(msg)
    });

    expect(callCount).toBeGreaterThan(2);
    expect(progressUpdates.some(p => p.includes('Queued for automatic retry'))).toBe(true);
    expect(reply).toContain('Gravitational wave strain detected and verified on-chain');
    expect(reply).toContain('- @quarky');
  });

  it('queryQuarkyFactCheck returns transparent offline diagnostic error after all retries fail (no fake generic analysis)', async () => {
    global.fetch = vi.fn().mockImplementation(() => Promise.reject(new Error('Connection refused by LM Studio host')));

    const reply = await queryQuarkyFactCheck({
      postContent: 'Can you solve the quantum measurement problem?',
      postAuthor: '@Physicist99',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      model: 'qwen2.5-27b-instruct',
      maxRetries: 1,
      baseRetryDelayMs: 10
    });

    expect(reply).toContain('LM Studio Inference Backend Offline');
    expect(reply).toContain('qwen2.5-27b-instruct');
    expect(reply).toContain('Queue Job ID:');
    expect(reply).not.toContain('Technical parameters verified across active knowledge bases');
    expect(reply).not.toContain('While live neural inference on the AMD Ryzen Stryx AI HALO cluster is connecting');
  });

  it('retryQuarkyQueueJob re-enqueues and executes job from active queue', async () => {
    clearQuarkyQueue();
    global.fetch = vi.fn().mockImplementation(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        choices: [{ message: { content: 'Retried inference output ready. - @quarky' } }]
      })
    }));

    // Seed a failed job
    const queue = getQuarkyQueue();
    const testJobId = 'q_test_manual_retry_123';
    queue.push({
      id: testJobId,
      postAuthor: '@ManualTester',
      postType: 'Boson',
      postContent: 'Testing manual retry button from admin queue',
      model: 'qwen2.5-27b-instruct',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      status: 'FAILED',
      logs: []
    });

    const retryResult = await retryQuarkyQueueJob(testJobId, { maxRetries: 0, baseRetryDelayMs: 5 });
    expect(retryResult).toContain('Retried inference output ready');
  });

  it('correctly classifies vision photo analysis and character translation queries as LLM/Vision instead of ComfyUI generation', () => {
    expect(isImageGenerationRequest('@quarky please analyze this photo and use vision skills to translate the characters on the image')).toBe(false);
    expect(isImageGenerationRequest('@quarky can you translate the characters on this picture?')).toBe(false);
    expect(isImageGenerationRequest('@quarky inspect this image and describe what is in it')).toBe(false);
    expect(isImageGenerationRequest('@quarky what does this sign say? OCR this image')).toBe(false);
    expect(isImageGenerationRequest('@quarky generate image of a futuristic quantum supercomputer')).toBe(true);
    expect(isImageGenerationRequest('@quarky gai bot "Quantum nebula"')).toBe(true);
  });

  it('passes multimodal image_url and resolves bearer token from localStorage in queryQuarkyFactCheck', async () => {
    localStorage.setItem('quarky_ai_bearer_token', 'lm_token_secret_xyz999');
    let capturedHeaders = null;
    let capturedBody = null;

    global.fetch = vi.fn().mockImplementation((url, opts) => {
      capturedHeaders = opts.headers;
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          choices: [{ message: { content: 'The characters on the image translate to "Quantum Superconductivity". - @quarky' } }]
        })
      });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: '@quarky please analyze this photo and use vision skills to translate the characters on the image',
      postAuthor: '@VisionResearcher',
      attachedImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      maxRetries: 0,
      baseRetryDelayMs: 0
    });

    expect(capturedHeaders['Authorization']).toBe('Bearer lm_token_secret_xyz999');
    expect(capturedBody.messages[1].content).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'text' }),
      expect.objectContaining({
        type: 'image_url',
        image_url: { url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }
      })
    ]));
    expect(reply).toContain('The characters on the image translate to "Quantum Superconductivity"');
  });
});

describe('Quarky Inference Profile Engine', () => {
  afterEach(() => {
    localStorage.removeItem(QUARKY_PROFILES_STORAGE_KEY);
    clearQuarkyQueue();
  });

  it('sanitizeSamplingParams keeps only valid numeric params and strips junk', () => {
    expect(sanitizeSamplingParams({ temperature: 0.2, top_p: 0.95, max_tokens: 1234.7 })).toEqual({
      temperature: 0.2, top_p: 0.95, max_tokens: 1235
    });
    expect(sanitizeSamplingParams({ temperature: 'fast', max_tokens: 0, top_k: NaN, unknown_key: 1 })).toEqual({});
    expect(sanitizeSamplingParams(null)).toEqual({});
  });

  it('sanitizeSamplingParams validates thinking_level, seed and rejects invalid combos', () => {
    expect(sanitizeSamplingParams({ thinking_level: 'HIGH' })).toEqual({ thinking_level: 'high' });
    expect(sanitizeSamplingParams({ thinking_level: 'banana' })).toEqual({});
    expect(sanitizeSamplingParams({ seed: 42 })).toEqual({ seed: 42 });
    expect(sanitizeSamplingParams({ seed: 4.2 })).toEqual({});
  });

  it('matchQuarkyProfile returns first enabled keyword match in priority order', () => {
    const profiles = [
      { id: 'a', name: 'Physics', enabled: true, keywords: ['higgs', 'boson'], params: { temperature: 0.2 } },
      { id: 'b', name: 'Cosmology', enabled: true, keywords: ['higgs field'], params: { temperature: 0.5 } },
      { id: 'c', name: 'Disabled', enabled: false, keywords: ['higgs'], params: { temperature: 0.9 } }
    ];
    expect(matchQuarkyProfile('what is the Higgs field?', profiles).id).toBe('a');
    expect(matchQuarkyProfile('dark matter and boson decay', profiles).id).toBe('a');
    expect(matchQuarkyProfile('unrelated topic', profiles)).toBeNull();
  });

  it('matchQuarkyProfile skips disabled profiles and falls back to keyword-less default', () => {
    const profiles = [
      { id: 'a', name: 'Disabled physics', enabled: false, keywords: ['higgs'], params: {} },
      { id: 'd', name: 'Default', enabled: true, keywords: [], params: { temperature: 0.4 } },
      { id: 'p', name: 'Physics', enabled: true, keywords: ['higgs'], params: { temperature: 0.1 } }
    ];
    expect(matchQuarkyProfile('higgs boson mass', profiles).id).toBe('p');
    expect(matchQuarkyProfile('totally different subject', profiles).id).toBe('d');
    expect(matchQuarkyProfile('   ', profiles)).toBeNull();
    expect(matchQuarkyProfile('', profiles)).toBeNull();
  });

  it('resolveQuarkyInferenceParams extracts sanitized params and model override', () => {
    const profiles = [{
      id: 'm', name: 'Moody', keywords: ['poem'],
      params: { temperature: 1.1, max_tokens: 512.4, top_k: 'oops', model: 'creative-model-9b', junk: true }
    }];
    const result = resolveQuarkyInferenceParams('write me a poem', profiles);
    expect(result.profile.name).toBe('Moody');
    expect(result.model).toBe('creative-model-9b');
    expect(result.params).toEqual({ temperature: 1.1, max_tokens: 512 });
    expect(resolveQuarkyInferenceParams('no match here', profiles)).toEqual({ profile: null, params: {}, model: null });
  });

  it('resolveQuarkyInferenceParams falls back to localStorage profiles when none passed', () => {
    saveQuarkyProfiles([{ id: 's', name: 'Stored', keywords: ['stored-keyword'], params: { temperature: 0.11 } }]);
    const result = resolveQuarkyInferenceParams('a stored-keyword request', null);
    expect(result.profile.name).toBe('Stored');
    expect(result.params).toEqual({ temperature: 0.11 });
    expect(result.model).toBeNull();
  });

  it('queryQuarkyFactCheck applies matched profile model + sampling overrides to the LLM request body', async () => {
    let capturedBody = null;
    global.fetch = vi.fn().mockImplementation((url, opts) => {
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ choices: [{ message: { content: 'Profile-applied fact-check response. - @quarky' } }] })
      });
    });

    const reply = await queryQuarkyFactCheck({
      postContent: 'Higgs boson decay fact-check please',
      postAuthor: '@Physicist',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      model: 'base-model-7b',
      maxRetries: 0,
      baseRetryDelayMs: 0,
      quarkyProfiles: [{
        id: 'pf', name: 'Physics Precision', keywords: ['higgs'],
        params: { temperature: 0.25, max_tokens: 2048, top_p: 0.9, model: 'precision-model-9b' }
      }]
    });

    expect(capturedBody.model).toBe('precision-model-9b');
    expect(capturedBody.temperature).toBe(0.25);
    expect(capturedBody.max_tokens).toBe(2048);
    expect(capturedBody.top_p).toBe(0.9);
    expect(reply).toContain('Profile-applied fact-check response');

    const queue = getQuarkyQueue();
    const item = queue.find(q => q.postContent === 'Higgs boson decay fact-check please');
    expect(item.profile).toBe('Physics Precision');
    expect(item.logs.join(' ')).toContain('Applied Quarky profile');
  });

  it('queryQuarkyFactCheck keeps base sampling defaults when no profile matches', async () => {
    let capturedBody = null;
    global.fetch = vi.fn().mockImplementation((url, opts) => {
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ choices: [{ message: { content: 'Base default response. - @quarky' } }] })
      });
    });

    await queryQuarkyFactCheck({
      postContent: 'unrelated chatter without keywords',
      postAuthor: '@Lurker',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      maxRetries: 0,
      baseRetryDelayMs: 0,
      quarkyProfiles: [{ id: 'pf', name: 'Physics Precision', keywords: ['higgs'], params: { temperature: 0.25 } }]
    });

    expect(capturedBody.temperature).toBe(0.7);
    expect(capturedBody.max_tokens).toBe(1200);
  });
});

