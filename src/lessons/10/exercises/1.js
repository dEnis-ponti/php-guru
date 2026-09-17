// src\lessons\10\exercises\1.js

"use strict";

// Пример 1: Использование необъявленной переменной
/*
function example1() {
    x = 10; // Без "use strict" — создаётся глобальная переменная
            // С "use strict" — ошибка: ReferenceError
}
example1();
*/

// Пример 2: Дублирование параметров функции
/*
function example2(a, a) { // Без "use strict" — второй параметр перезаписывает первый
                          // С "use strict" — ошибка: SyntaxError
    console.log(a);
}
*/

// Пример 3: this в глобальной функции
function example3() {
    console.log(this); 
    // Без "use strict" — this = window (в браузере)
                       // С "use strict" — this = undefined
}
example3();

// Пример 4: Удаление переменной
/*
let y = 5;
delete y; // Без "use strict" — игнорируется (в нестрогом режиме)
          // С "use strict" — ошибка: SyntaxError
*/

// Пример 5: Использование with (запрещено)
/*
with (Math) { // С "use strict" — ошибка: SyntaxError
    console.log(cos(PI));
}
*/

// Вывод: "use strict" делает код чище, безопаснее и помогает находить скрытые ошибки.
console.log("Строгий режим активирован.");