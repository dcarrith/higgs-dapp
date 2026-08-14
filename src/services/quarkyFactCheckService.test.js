import { describe, it, expect } from 'vitest';
import { isImageGenerationRequest, extractImagePrompt, queryComfyUiImageGeneration, queryQuarkyFactCheck } from './quarkyFactCheckService';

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
      postAuthor: 'Researcher_Quantum'
    });

    expect(reply).toContain('Higgs field');
    expect(reply).toContain('Brout-Englert-Higgs');
    expect(reply).toContain('invariant rest mass');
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
});
