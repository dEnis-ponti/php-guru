// Исправление порядка дней недели и использование более современного синтаксиса
const week = {
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
    7: 'Sunday'
};

// Используем Object.values() для прямого получения значений
Object.values(week).forEach(day => console.log(day));