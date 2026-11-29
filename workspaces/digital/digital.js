'use strict';

const parseBinary = (id) => {
  const value = document.getElementById(id).value.trim();
  if (!/^[01]+$/.test(value)) throw new Error('Enter binary digits only (0 and 1).');
  return BigInt(`0b${value}`);
};
document.getElementById('digital-calculate').addEventListener('click', () => {
  try {
    const a = parseBinary('digital-a');
    const b = parseBinary('digital-b');
    let result;
    switch (document.getElementById('digital-operation').value) {
      case 'add': result = a + b; break;
      case 'subtract': result = a - b; break;
      case 'multiply': result = a * b; break;
      case 'divide':
        if (b === 0n) throw new Error('Cannot divide by zero.');
        result = a / b;
        break;
      default: throw new Error('Choose a supported operation.');
    }
    const negative = result < 0n;
    const magnitude = negative ? -result : result;
    document.getElementById('digital-result').textContent =
      `${negative ? '-' : ''}0b${magnitude.toString(2)}\nDecimal: ${result.toString()}`;
  } catch (error) {
    document.getElementById('digital-result').textContent = `Error: ${error.message}`;
  }
});
document.querySelectorAll('.gate').forEach((button) => button.addEventListener('click', () => {
  const a = Number(document.getElementById('gate-a').value);
  const b = Number(document.getElementById('gate-b').value);
  const gates = {
    AND: a & b,
    OR: a | b,
    XOR: a ^ b,
    NAND: 1 - (a & b),
    NOR: 1 - (a | b),
    XNOR: 1 - (a ^ b),
  };
  document.getElementById('gate-result').textContent = `${button.dataset.gate}(${a}, ${b}) = ${gates[button.dataset.gate]}`;
}));
