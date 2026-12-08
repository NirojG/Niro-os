// A bounded arithmetic parser, deliberately separate from JavaScript evaluation.
export function calculate(source){
  if(typeof source!=='string'||source.length>240||!source.trim())throw new Error('Enter a calculation first.');
  const tokens=source.replace(/\s/g,'').match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%]/g)||[];
  if(tokens.join('')!==source.replace(/\s/g,''))throw new Error('Use numbers, brackets, and + − × ÷ % only.');
  let index=0,depth=0;
  function primary(){if(++depth>30)throw new Error('This calculation has too many brackets.');let value;const token=tokens[index++];if(token==='('){value=expression();if(tokens[index++]!==')')throw new Error('Check your brackets.');}else if(token==='+')value=primary();else if(token==='-')value=-primary();else if(token!==undefined&&/^\d|^\./.test(token))value=Number(token);else throw new Error('Check the calculation.');depth--;return value;}
  function product(){let value=primary();while(['*','/','%'].includes(tokens[index])){const op=tokens[index++],right=primary();if((op==='/'||op==='%')&&right===0)throw new Error('Cannot divide by zero.');value=op==='*'?value*right:op==='/'?value/right:value%right;}return value;}
  function expression(){let value=product();while(['+','-'].includes(tokens[index])){const op=tokens[index++],right=product();value=op==='+'?value+right:value-right;}return value;}
  const result=expression();if(index!==tokens.length||!Number.isFinite(result))throw new Error('This calculation could not be completed.');return result;
}
export function convertUnit(value,kind){
  if(typeof value==='string'&&!value.trim())throw new Error('Enter a valid number.');
  const amount=Number(value);if(!Number.isFinite(amount))throw new Error('Enter a valid number.');
  const conversions={'c-f':[amount*9/5+32,'°F'],'f-c':[(amount-32)*5/9,'°C'],'kg-lb':[amount*2.2046226218,'lb'],'lb-kg':[amount/2.2046226218,'kg'],'km-mi':[amount*0.6213711922,'mi'],'mi-km':[amount/0.6213711922,'km'],'cm-in':[amount/2.54,'in'],'in-cm':[amount*2.54,'cm']};
  if(!conversions[kind])throw new Error('Choose a supported conversion.');return conversions[kind];
}
