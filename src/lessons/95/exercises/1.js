let obj = {'removableVar': 'value'};
console.log(obj['removableVar']);
delete obj['removableVar'];
console.log(obj['removableVar']); // log like 'undefined'