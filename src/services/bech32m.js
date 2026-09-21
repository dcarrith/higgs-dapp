/**
 * BIP-0350 and Chia CHIP-0002 compliant Bech32m Encoding and Decoding Utility
 * Supports authentic Chia offer files (HRP 'offer'), addresses ('xch', 'txch'),
 * and singleton IDs ('nft', 'did:chia:').
 */

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32M_CONST = 0x2bc830a3;

function polymod(values) {
  let chk = 1;
  for (let p = 0; p < values.length; ++p) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ values[p];
    for (let i = 0; i < 5; ++i) {
      if ((top >> i) & 1) {
        chk ^= GENERATOR[i];
      }
    }
  }
  return chk;
}

function hrpExpand(hrp) {
  const ret = [];
  for (let p = 0; p < hrp.length; ++p) {
    ret.push(hrp.charCodeAt(p) >> 5);
  }
  ret.push(0);
  for (let p = 0; p < hrp.length; ++p) {
    ret.push(hrp.charCodeAt(p) & 31);
  }
  return ret;
}

function verifyChecksum(hrp, data) {
  return polymod(hrpExpand(hrp).concat(data)) === BECH32M_CONST;
}

function createChecksum(hrp, data) {
  const values = hrpExpand(hrp).concat(data).concat([0, 0, 0, 0, 0, 0]);
  const mod = polymod(values) ^ BECH32M_CONST;
  const ret = [];
  for (let p = 0; p < 6; ++p) {
    ret.push((mod >> (5 * (5 - p))) & 31);
  }
  return ret;
}

/**
 * Converts bytes (8-bit) to 5-bit words or vice-versa
 */
export function convertBits(data, fromBits, toBits, pad = true) {
  let acc = 0;
  let bits = 0;
  const ret = [];
  const maxv = (1 << toBits) - 1;
  for (let p = 0; p < data.length; ++p) {
    const value = data[p];
    if (value < 0 || (value >> fromBits) !== 0) {
      return null;
    }
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) {
      ret.push((acc << (toBits - bits)) & maxv);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv)) {
    return null;
  }
  return ret;
}

/**
 * Encodes an HRP and byte payload into a valid Bech32m string
 * @param {string} hrp - Human readable prefix (e.g. 'offer', 'xch', 'txch')
 * @param {Uint8Array|Array<number>} dataBytes - Raw payload bytes
 * @returns {string} Bech32m encoded string
 */
export function encodeBech32m(hrp, dataBytes) {
  const words = convertBits(Array.from(dataBytes), 8, 5, true);
  if (!words) throw new Error('Failed to convert bits for Bech32m encoding');
  const combined = words.concat(createChecksum(hrp.toLowerCase(), words));
  let ret = hrp.toLowerCase() + '1';
  for (let p = 0; p < combined.length; ++p) {
    ret += CHARSET.charAt(combined[p]);
  }
  return ret;
}

/**
 * Decodes a Bech32m string
 * @param {string} bechString
 * @returns {{ hrp: string, data: Uint8Array }}
 */
export function decodeBech32m(bechString) {
  if (!bechString || typeof bechString !== 'string') {
    throw new Error('Invalid Bech32m string');
  }
  const clean = bechString.trim().toLowerCase();
  const sep = clean.lastIndexOf('1');
  if (sep === -1 || sep === 0 || sep + 7 > clean.length) {
    throw new Error('Invalid Bech32m separator or length');
  }

  const hrp = clean.substring(0, sep);
  const dataChars = clean.substring(sep + 1);
  const words = [];

  for (let i = 0; i < dataChars.length; ++i) {
    const d = CHARSET.indexOf(dataChars.charAt(i));
    if (d === -1) {
      throw new Error(`Invalid Bech32m character at index ${i}: "${dataChars.charAt(i)}"`);
    }
    words.push(d);
  }

  if (!verifyChecksum(hrp, words)) {
    throw new Error('Invalid Bech32m checksum');
  }

  const dataWords = words.slice(0, words.length - 6);
  const bytes = convertBits(dataWords, 5, 8, false);
  if (!bytes) {
    throw new Error('Failed to convert 5-bit words back to 8-bit bytes');
  }

  return { hrp, data: new Uint8Array(bytes) };
}

/**
 * Checks if a string is a valid Bech32m string with expected HRP
 */
export function isValidBech32m(str, expectedHrp = null) {
  try {
    const res = decodeBech32m(str);
    if (expectedHrp && res.hrp !== expectedHrp.toLowerCase()) {
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}
