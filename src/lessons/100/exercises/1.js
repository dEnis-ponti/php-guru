// test reference for array and obj

const origArr = [1,2,3];
const origObj = {'var': 'yes', 'var2': 'no', 'null': 0}
let editedArr = origArr;
editedArr[3] = 4;
console.log(editedArr + ' is edited Arr');
console.log(origArr + ' is orig Arr (example of references mechanic)');
let editedObj = origObj;
editedObj[3] = 4;
console.log(editedObj);
console.log(origObj);