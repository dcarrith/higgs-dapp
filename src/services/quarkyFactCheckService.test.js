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
});
