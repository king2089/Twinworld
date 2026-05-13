const fs = require('fs');
const content = fs.readFileSync('/Users/kendallgipson/Desktop/clover2.0/src/screens/MusicPickerScreen.js', 'utf8');

let openBraces = 0;
let closeBraces = 0;
let openParens = 0;
let closeParens = 0;
let openJSX = 0;
let closeJSX = 0;

for (let i = 0; i < content.length; i++) {
  if (content[i] === '{') openBraces++;
  if (content[i] === '}') closeBraces++;
  if (content[i] === '(') openParens++;
  if (content[i] === ')') closeParens++;
  if (content.substr(i, 2) === '<>') openJSX++;
  if (content.substr(i, 3) === '</>') closeJSX++;
}

console.log(`Braces: { ${openBraces}, } ${closeBraces}`);
console.log(`Parens: ( ${openParens}, ) ${closeParens}`);
console.log(`JSX: <> ${openJSX}, </> ${closeJSX}`);
