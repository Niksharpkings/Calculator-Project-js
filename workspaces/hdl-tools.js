'use strict';

const config = window.HDL_CONFIG;
const output = (id, value) => { document.getElementById(id).textContent = String(value); };
const parseDigits = (digits, radix) => {
  const clean = digits.replace(/_/g, '');
  if (!clean || [...clean.toLowerCase()].some((digit) => {
    const value = parseInt(digit, 36);
    return !Number.isInteger(value) || value >= radix;
  })) throw new Error(`Digits are invalid for base ${radix}.`);
  return [...clean.toLowerCase()].reduce((value, digit) => value * BigInt(radix) + BigInt(parseInt(digit, 36)), 0n);
};
function parseHdlLiteral(text) {
  const source = text.trim();
  if (config.language === 'vhdl') return parseVhdlLiteral(source);
  const match = source.match(/^(-)?(?:(\d+))?'([sS]?)([bBoOdDhH])([0-9a-fA-F_]+)$/);
  if (!match && !/^[+-]?\d[\d_]*$/.test(source)) {
    throw new Error('Use a decimal integer or sized literal such as 8\'hA5 or 4\'b1010. x/z states are not evaluated.');
  }
  if (!match) {
    const value = BigInt(source.replace(/_/g, ''));
    const signed = true;
    const width = Math.max(32, bitLength(value < 0n ? -value : value) + (value < 0n ? 1 : 0));
    return { value, width, signed, radix: 10 };
  }
  const [, negative, widthText, signedFlag, baseFlag, digits] = match;
  const radix = { b: 2, o: 8, d: 10, h: 16 }[baseFlag.toLowerCase()];
  const width = widthText ? Number(widthText) : Math.max(32, bitLength(parseDigits(digits, radix)));
  if (!Number.isInteger(width) || width < 1 || width > 4096) throw new Error('Bit width must be from 1 to 4096.');
  let value = parseDigits(digits, radix);
  if (negative) value = -value;
  const signed = Boolean(signedFlag);
  const limit = 1n << BigInt(width);
  if (signed && radix !== 10 && !negative && value >= limit) {
    throw new Error(`Bit pattern does not fit in ${width} bits.`);
  } else if (signed && radix !== 10 && !negative && value >= limit / 2n) value -= limit;
  else if (signed) {
    const min = -(limit / 2n), max = limit / 2n - 1n;
    if (value < min || value > max) throw new Error(`Signed value does not fit in ${width} bits.`);
  } else if (value < 0n || value >= limit) {
    throw new Error(`Value does not fit in an unsigned ${width}-bit vector.`);
  }
  return { value, width, signed, radix };
}
function parseVhdlLiteral(source) {
  const bitString = source.match(/^([bBoOxX])"([0-9a-fA-F_]+)"$/);
  let value, width;
  if (bitString) {
    const radix = { b: 2, o: 8, x: 16 }[bitString[1].toLowerCase()];
    const digits = bitString[2].replace(/_/g, '');
    value = parseDigits(digits, radix);
    width = digits.length * Math.log2(radix);
  } else {
    const based = source.match(/^([2-9]|1[0-6])#([0-9a-fA-F_]+)#$/);
    if (based) {
      const radix = Number(based[1]);
      value = parseDigits(based[2], radix);
      width = Math.max(1, bitLength(value));
    } else if (/^[+-]?\d[\d_]*$/.test(source)) {
      value = BigInt(source.replace(/_/g, ''));
      width = Math.max(1, bitLength(value < 0n ? -value : value) + (value < 0n ? 1 : 0));
    } else {
      throw new Error('Use a decimal, base#digits# or B/O/X bit-string literal.');
    }
  }
  if (!Number.isInteger(width) || width < 1 || width > 4096) throw new Error('Literal width must be from 1 to 4096 bits.');
  return { value, width, signed: false, radix: 10 };
}
function bitLength(value) {
  return value === 0n ? 1 : value.toString(2).length;
}
function displayLiteral() {
  try {
    const { value, width, signed } = parseHdlLiteral(document.getElementById('hdl-literal').value);
    const mask = (1n << BigInt(width)) - 1n;
    const bits = (value & mask).toString(2).padStart(width, '0');
    const hex = (value & mask).toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0');
    output('literal-result', `Value = ${value}\nWidth = ${width} bit${width === 1 ? '' : 's'}${signed ? ' (signed)' : ''}\nBits = ${bits}\nHex = 0x${hex}`);
  } catch (error) {
    output('literal-result', `Error: ${error.message}`);
  }
}
function showBusWidth() {
  const high = Number(document.getElementById('bus-high').value);
  const low = Number(document.getElementById('bus-low').value);
  if (!Number.isSafeInteger(high) || !Number.isSafeInteger(low)) {
    output('bus-result', 'Error: Enter safe integer indices.');
    return;
  }
  const width = Math.abs(high - low) + 1;
  if (width > 4096) {
    output('bus-result', 'Error: Bus width is limited to 4096 bits.');
    return;
  }
  const vector = config.language === 'vhdl'
    ? `std_logic_vector(${high} ${high >= low ? 'downto' : 'to'} ${low})`
    : `${config.type} [${high}:${low}]`;
  output('bus-result', `Width = ${width} bit${width === 1 ? '' : 's'}\nDeclaration: ${config.declaration.replace('{type}', vector).replace('{name}', 'data')}`);
}
function showGateTable() {
  const gates = {
    AND: (a, b) => a & b,
    OR: (a, b) => a | b,
    XOR: (a, b) => a ^ b,
    NAND: (a, b) => 1 - (a & b),
    NOR: (a, b) => 1 - (a | b),
    XNOR: (a, b) => 1 - (a ^ b),
  };
  const rows = [[0, 0], [0, 1], [1, 0], [1, 1]];
  output('gate-result', `A B | ${Object.keys(gates).join('  ')}\n` +
    rows.map(([a, b]) => `${a} ${b} | ${Object.values(gates).map((gate) => gate(a, b)).join('   ')}`).join('\n'));
}
document.title = `calculator.project | ${config.title}`;
document.getElementById('hdl-heading').textContent = config.title;
document.getElementById('hdl-description').textContent = config.description;
document.getElementById('literal-example').textContent = config.example;
document.getElementById('declaration-example').textContent = config.declarationExample;
document.getElementById('parse-literal').addEventListener('click', displayLiteral);
document.getElementById('bus-width').addEventListener('click', showBusWidth);
document.getElementById('show-gates').addEventListener('click', showGateTable);
