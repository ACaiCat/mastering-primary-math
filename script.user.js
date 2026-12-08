// ==UserScript==
// @name         我的小学数学非常好
// @namespace    https://www.fzu.edu.cn/
// @version      0.3
// @description  自动识别fzu教务处的验证码(本地)并填充
// @author       柠檬味氨水, Cai
// @match        https://jwcjwxt2.fzu.edu.cn:82/login.htm
// @grant        GM_xmlhttpRequest
// @updateURL    https://github.com/ACaiCat/mastering-primary-math/raw/refs/heads/main/script.user.js
// @downloadURL  https://github.com/ACaiCat/mastering-primary-math/raw/refs/heads/main/script.user.js
// ==/UserScript==

(function () {
    'use strict';

    const CHAR_WIDTH = 6;
    const CHAR_HEIGHT = 10;
    const MIN_IMAGE_WIDTH = 48;
    const SITES = [2, 12, 32, 42];

    // 验证码背景 RGB(255, 250, 250)
    const BG_R = 255;
    const BG_G = 250;
    const BG_B = 250;

    // 0-8 的 6×10 行位掩码，按像素数降序排列
    const DIGIT_TEMPLATES = [
        {
            digit: 0,
            mask: [
                0b011110,
                0b100001,
                0b100001,
                0b101101,
                0b101101,
                0b101101,
                0b101101,
                0b100001,
                0b100001,
                0b011110,
            ],
        },
        {
            digit: 8,
            mask: [
                0b011110,
                0b100001,
                0b100001,
                0b100001,
                0b011110,
                0b010010,
                0b100001,
                0b100001,
                0b100001,
                0b011110,
            ],
        },
        {
            digit: 5,
            mask: [
                0b111111,
                0b100000,
                0b100000,
                0b101110,
                0b110001,
                0b000001,
                0b000001,
                0b100001,
                0b100001,
                0b011110,
            ],
        },
        {
            digit: 6,
            mask: [
                0b001110,
                0b010001,
                0b100000,
                0b100000,
                0b101110,
                0b110001,
                0b100001,
                0b100001,
                0b100001,
                0b011110,
            ],
        },
        {
            digit: 4,
            mask: [
                0b000100,
                0b000100,
                0b001100,
                0b010100,
                0b100100,
                0b100100,
                0b111111,
                0b000100,
                0b000100,
                0b001111,
            ],
        },
        {
            digit: 2,
            mask: [
                0b011110,
                0b100001,
                0b100001,
                0b000001,
                0b000010,
                0b000100,
                0b001000,
                0b010000,
                0b100001,
                0b111111,
            ],
        },
        {
            digit: 3,
            mask: [
                0b011110,
                0b100001,
                0b100001,
                0b000010,
                0b001100,
                0b000010,
                0b000001,
                0b100001,
                0b100001,
                0b011110,
            ],
        },
        {
            digit: 7,
            mask: [
                0b111111,
                0b100010,
                0b100010,
                0b000100,
                0b000100,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
            ],
        },
        {
            digit: 1,
            mask: [
                0b001000,
                0b111000,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
                0b001000,
                0b111110,
            ],
        },
    ];

    // 将单个 6×10 区域转为行位掩码
    function extractMask(pixels, imgWidth, startX) {
        const mask = new Uint8Array(CHAR_HEIGHT);
        for (let y = 0; y < CHAR_HEIGHT; y++) {
            let row = 0;
            const rowOffset = (y * imgWidth + startX) * 4;
            for (let x = 0; x < CHAR_WIDTH; x++) {
                const idx = rowOffset + x * 4;
                row <<= 1;
                if (pixels[idx] !== BG_R || pixels[idx + 1] !== BG_G || pixels[idx + 2] !== BG_B) {
                    row |= 1;
                }
            }
            mask[y] = row;
        }
        return mask;
    }

    // 匹配模板（按像素数降序，满足超集即命中）
    function matchTemplate(vMask) {
        for (let i = 0; i < DIGIT_TEMPLATES.length; i++) {
            const tpl = DIGIT_TEMPLATES[i];
            let matched = true;
            for (let y = 0; y < CHAR_HEIGHT; y++) {
                if ((vMask[y] & tpl.mask[y]) !== tpl.mask[y]) {
                    matched = false;
                    break;
                }
            }
            if (matched) {
                return tpl.digit;
            }
        }
        return null;
    }

    // 主识别函数：解析整个验证码图
    function recognizeCaptcha(imgElement) {
        return new Promise((resolve, reject) => {
            const width = imgElement.naturalWidth || imgElement.width;
            const height = imgElement.naturalHeight || imgElement.height;
            if (width < MIN_IMAGE_WIDTH || height < CHAR_HEIGHT) {
                reject(new Error(`image size ${width}x${height} is smaller than required ${MIN_IMAGE_WIDTH}x${CHAR_HEIGHT}`));
                return;
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imgElement, 0, 0);
            const pixels = ctx.getImageData(0, 0, width, height).data;

            const digits = [];
            for (let idx = 0; idx < SITES.length; idx++) {
                const s = SITES[idx];
                const vMask = extractMask(pixels, width, s);
                const digit = matchTemplate(vMask);
                if (digit === null) {
                    reject(new Error(`no template matched at position ${idx} (x=${s})`));
                    return;
                }
                digits.push(digit);
            }

            console.log('🤔 识别结果:', digits);
            const num1 = digits[0] * 10 + digits[1];
            const num2 = digits[2] * 10 + digits[3];
            resolve(num1 + num2);
        });
    }

    // 主流程
    async function processCaptcha() {
        try {
            const result = await recognizeCaptcha(captchaImage);
            captchaInput.value = result.toString();
            console.log('✅ 本地识别成功，结果:', result);
        } catch (e) {
            console.error('❌ 识别失败:', e);
        }
    }

    const captchaImage = document.getElementById('yzm_pic');
    const captchaInput = document.getElementById('Verifycode');

    if (captchaImage && captchaInput) {
        // 等待图片加载完成
        if (captchaImage.complete && captchaImage.naturalHeight !== 0) {
            processCaptcha();
        } else {
            captchaImage.onload = processCaptcha;
        }

        // 监听验证码刷新
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (mutation.type === 'attributes' && mutation.attributeName === 'src') {
                    captchaImage.onload = processCaptcha;
                }
            });
        });

        observer.observe(captchaImage, {
        attributes: true,
        attributeFilter: ['src']
        });

    } else {
        console.error('❌ 未找到验证码元素');
    }


})();