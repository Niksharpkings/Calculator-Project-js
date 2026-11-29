# Calculator Project (JavaScript)

A dependency-free, browser-based mathematics workbench built with vanilla HTML, CSS, and JavaScript.

## Github pages:

https://niksharpkings.github.io/Calculator-Project-js

## Github Repo:

https://github.com/Niksharpkings/Calculator-Project-js

## Run it

Open `index.html` in a modern browser, or open `workspaces/index.html` to launch a focused standalone workspace page. No build step, package installation, external font, or server-side service is required. SHA-256 and password-based encryption use the browser Web Crypto API and require HTTPS or localhost.

Each workspace has its own folder under `workspaces/`, containing an `index.html` page and its matching `.js` and `.css` files. Shared page-shell assets are kept at the `workspaces/` level. Scientific, Graphic, Programmer, Statistics, Matrices & Complex, Geometry & Units, Finance, Discrete Math, Numerical Lab, Signals & Control, and Hash & Encoding host their corresponding calculator panel. Digital has standalone binary-arithmetic and logic-gate tools. Verilog HDL, VHDL, and SystemVerilog include language-specific literal and bus-width helpers.

## Implemented tools

- **Scientific calculator:** arithmetic, powers, factorial, constants, common real-valued functions, and degree/radian trigonometry.
- **Algebra and equations:** solve quadratic equations (including complex roots), 2×2 linear systems, and find sign-changing roots numerically.
- **Calculus:** central-difference derivative and Simpson-rule definite integral estimates.
- **Graphing:** responsive 2D plots for real-valued expressions of x.
- **Programmer math:** binary, octal, decimal, and hexadecimal conversions using arbitrary-size integers; fixed-width bitwise arithmetic; Gray code, BCD, Excess-3, and one's/two's-complement views.
- **Statistics and data analysis:** count, mean, median, mode, quartiles, range, population variance, and standard deviation.
- **Probability and combinatorics:** exact BigInt combinations and binomial probabilities.
- **Vectors / AI math basics:** dot product, Euclidean distance, cosine similarity, and softmax for numeric vectors. This is not an AI model or inference engine.
- **Linear algebra and complex numbers:** matrix addition, multiplication, determinant, inverse, transpose, and basic complex arithmetic.
- **Geometry and units:** circle, rectangle, triangle, sphere, and cylinder measurements; length, mass, time, volume, and temperature conversions.
- **Finance:** compound growth and fixed-rate loan payment estimates.
- **Discrete math:** set union/intersection/difference, gcd/lcm/primality, modular exponentiation, propositional truth values and truth tables, and pure equilibria for a symmetric 2×2 game.
- **Numerical methods:** fixed-step RK4 for a first-order scalar initial-value problem and golden-section minimization over an interval.
- **Signals and control:** sampled sine/square/sawtooth signals, a direct DFT peak estimate, and a first-order step response.
- **Encoding and cryptography:** SHA-256; local AES-256-GCM encryption/decryption with PBKDF2-SHA-256; ASCII replacement display; Unicode code points; UTF-8 bytes; UTF-16 code units; and UTF-32BE/LE inspection.
- **HDL references:** Verilog and SystemVerilog sized integer literal inspection, VHDL integer/based/bit-string literal inspection, bus/vector width declarations, and two-state combinational truth tables. These tools do not compile, synthesize, or simulate designs.

## Scope and accuracy

This is a growing calculator suite, not a computer algebra system or a complete implementation of every topic in the original wish list. Calculus, root finding, graphing, ODE integration, optimization, and spectral analysis are numerical approximations. The algebra solver covers quadratics and 2×2 systems, not general symbolic algebra or arbitrary equation systems. Matrix operations are limited by browser resources.

Topics not yet implemented include general logic-puzzle and graph-theory solvers, topology, category theory, AI model training/inference, general control-system design, fixed-point and floating-point format tools, and diminished-radix arithmetic. UTF-32 is displayed as code-unit bytes, not exposed as a registered text encoding. UTF-7, UTF-1, and EBCDIC codecs are not supported; ASCII inspection substitutes `?` for non-ASCII characters. UTF-16 is shown as code units, not as UTF-16BE/LE byte streams.

Encryption is performed locally. Use a strong, unique passphrase and keep it safe—there is no recovery mechanism. This utility is not a substitute for a reviewed secure-storage design. Do not use the finance tools as financial advice.
