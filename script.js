const runner = document.querySelector('.runner');
const scoreCountDisplay = document.querySelector('.score-count'); 
const quizContainer = document.querySelector('.quiz-container');
const questionText = document.querySelector('.question-text');
const answerBtns = document.querySelectorAll('.answer-btn');
const fallingObjectsContainer = document.querySelector('.falling-objects-container');
const backgroundOffice = document.querySelector('.background-office');
const mobileStartBtn = document.querySelector('.mobile-start-btn'); 

let score = 0;
let isGameRunning = false;
let isQuizActive = false;
let currentQuestionIndex = -1;

let fallingObjects = []; 
let objectGeneratorInterval; 
let gameLoopInterval; 

const RUNNING_PHASE_DURATION = 3000; // 3 секунды бега между вопросами

// --- 1. БАЗА ДАННЫХ ВОПРОСОВ (Статья 79-ФЗ) ---
const questions = [
    {
        q: "Кто определяет порядок и условия проведения аттестации госслужащих (согласно 79-ФЗ)?",
        a: ["Президент РФ", "Правительство РФ", "Федеральный закон"],
        correct: "A", 
        expl: "Правильный ответ: Президент РФ (ст. 48, п. 10 79-ФЗ).",
    },
    {
        q: "Какова минимальная периодичность проведения аттестации госслужащих?",
        a: ["Раз в год", "Раз в два года", "Раз в три года"],
        correct: "C", 
        expl: "Правильный ответ: Раз в три года (ст. 48, п. 4 79-ФЗ).",
    },
    {
        q: "Кого из госслужащих нельзя аттестовать?",
        a: ["Беременных женщин", "Имеющих стаж менее года", "Всех вышеперечисленных"],
        correct: "A",
        expl: "Правильный ответ: Беременных женщин (ст. 48, п. 5 79-ФЗ).",
    },
    {
        q: "Что является основным критерием при аттестации госслужащих?",
        a: ["Личные качества", "Профессиональная служебная деятельность", "Стаж работы"],
        correct: "B",
        expl: "Правильный ответ: Профессиональная служебная деятельность (ст. 48, п. 3 79-ФЗ).",
    },
    {
        q: "Кто формирует аттестационную комиссию?",
        a: ["Представитель нанимателя", "Кадровое подразделение", "Профсоюз"],
        correct: "A",
        expl: "Правильный ответ: Представитель нанимателя (ст. 48, п. 8 79-ФЗ).",
    },
    {
        q: "Что не является основанием для внеочередной аттестации?",
        a: ["Решение представителя нанимателя", "Истечение срока служебного контракта", "Изменение должностных обязанностей"],
        correct: "B",
        expl: "Правильный ответ: Истечение срока служебного контракта (ст. 48, п. 1 79-ФЗ).",
    },
    {
        q: "По какой причине гражданскому служащему могут снизить классный чин по итогам аттестации?",
        a: ["Такого решения не принимается", "Несоответствие замещаемой должности", "Невыполнение плана работы"],
        correct: "A",
        expl: "Правильный ответ: Такого решения не принимается. Классный чин можно либо оставить, либо повысить/понизить должность, но не сам чин.",
    },
    {
        q: "Какое решение не может принять аттестационная комиссия?",
        a: ["Соответствует замещаемой должности", "Соответствует, но рекомендуется к включению в кадровый резерв", "Уволить гражданского служащего"],
        correct: "C",
        expl: "Правильный ответ: Уволить гражданского служащего. Комиссия может рекомендовать увольнение, но решение принимает представитель нанимателя.",
    },
];

// --- 2. ФУНКЦИИ УПРАВЛЕНИЯ ИГРОЙ ---

function startGame() {
    if (isGameRunning) return;
    isGameRunning = true;
    score = 0;
    currentQuestionIndex = -1;
    scoreCountDisplay.textContent = '0';

    quizContainer.classList.remove('active'); 
    mobileStartBtn.style.display = 'none'; 
    document.querySelectorAll('.answers-container button').forEach(btn => btn.style.display = 'block');

    startRunningPhase(); // Начинаем с фазы бега
}

function stopGame(message) {
    isGameRunning = false;
    isQuizActive = true; 
    
    clearInterval(objectGeneratorInterval); 
    clearInterval(gameLoopInterval); 
    backgroundOffice.classList.add('paused'); 
    
    // Удаляем все падающие объекты
    fallingObjects.forEach(obj => obj.element.remove());
    fallingObjects = [];

    // Показываем сообщение
    questionText.textContent = message + "\nНажмите ПРОБЕЛ (или TAP), чтобы начать заново!";
    quizContainer.classList.add('active');
    
    // Скрываем кнопки ответов
    answerBtns.forEach(btn => btn.style.display = 'none');

    // Если на мобильном, показываем кнопку "Начать" снова
    if (window.innerWidth <= 768) {
        mobileStartBtn.textContent = 'Начать заново';
        mobileStartBtn.style.display = 'block';
    }

    // Добавляем слушатель для перезапуска
    document.addEventListener('keydown', restartGame, { once: true });
    if (window.innerWidth <= 768) {
        mobileStartBtn.onclick = restartGame;
    }
}

function restartGame(event) {
    if (event && event.type === 'keydown' && event.code !== 'Space') return;
    
    document.removeEventListener('keydown', restartGame);
    if (window.innerWidth <= 768) {
        mobileStartBtn.onclick = null; 
    }
    
    startGame();
}

function startRunningPhase() {
    isQuizActive = false; // Разрешаем бег
    backgroundOffice.classList.remove('paused'); // Запускаем фон
    
    // Используем скорость генерации в зависимости от размера экрана 
    const generationRate = window.innerWidth > 768 ? 400 : 600; 
    
    objectGeneratorInterval = setInterval(generateFallingObject, generationRate); 
    gameLoopInterval = setInterval(updateFallingObjects, 20); 

    // Через RUNNING_PHASE_DURATION секунд переходим к вопросу
    setTimeout(showNextQuestion, RUNNING_PHASE_DURATION);
}

// --- 3. ЛОГИКА ВОПРОСОВ И ОТВЕТОВ ---

function showNextQuestion() {
    isQuizActive = true; // Блокируем новые действия
    clearInterval(objectGeneratorInterval); // Останавливаем генерацию новых объектов
    backgroundOffice.classList.add('paused'); // Останавливаем фон

    // Замораживаем все текущие падающие объекты
    fallingObjects.forEach(obj => {
        obj.element.classList.add('paused-fall');
    });

    currentQuestionIndex++;
    
    if (currentQuestionIndex >= questions.length) {
        stopGame(`Поздравляем! Вы прошли первый уровень (79-ФЗ) со счетом: ${score}!`);
        return;
    }
    
    const qData = questions[currentQuestionIndex];
    questionText.textContent = qData.q;

    const answerLabels = ['A', 'B', 'C'];
    answerBtns.forEach((btn, index) => {
        btn.textContent = `${answerLabels[index]}. ${qData.a[index]}`; 
        btn.onclick = () => handleAnswer(btn.getAttribute('data-answer'), qData);
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.style.display = 'block'; 
    });

    quizContainer.classList.add('active'); 
}

function handleAnswer(userAnswer, qData) {
    isQuizActive = false; 
    
    answerBtns.forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.5';
    });

    const isCorrect = (userAnswer === qData.correct);
    
    // Находим ближайший к персонажу объект для анимации
    let targetObject = null;
    const runnerX = runner.offsetLeft + runner.offsetWidth / 2;

    // Сортируем объекты по близости к персонажу
    const sortedObjects = fallingObjects
        .filter(obj => obj.element.classList.contains('paused-fall'))
        .sort((a, b) => {
            const aX = a.element.offsetLeft + a.element.offsetWidth / 2;
            const bX = b.element.offsetLeft + b.element.offsetWidth / 2;
            return Math.abs(aX - runnerX) - Math.abs(bX - runnerX);
        });
    
    if (sortedObjects.length > 0) {
        targetObject = sortedObjects[0];
    }

    if (isCorrect) {
        score++;
        scoreCountDisplay.textContent = score; 
        if (targetObject) {
            animateObjectToScore(targetObject.element);
        }
    } else {
        if (targetObject) {
            animateObjectToGround(targetObject.element);
        }
        runner.classList.add('stumbled');
        setTimeout(() => runner.classList.remove('stumbled'), 500);
    }

    // Удаляем остальные зависшие объекты
    fallingObjects = fallingObjects.filter(obj => {
        if (obj !== targetObject) {
            obj.element.remove();
            return false;
        }
        return true; 
    });

    // Ждем завершения анимаций, затем скрываем квиз и начинаем новую фазу бега
    setTimeout(() => {
        quizContainer.classList.remove('active');
        // Если был неверный ответ, ждем анимации падения, затем стартуем бег
        if (!isCorrect && targetObject) { 
            setTimeout(startRunningPhase, 800); 
        } else {
            startRunningPhase();
        }
    }, 1200); 
}

// --- 4. ЛОГИКА ПАДАЮЩИХ ОБЪЕКТОВ ---

function generateFallingObject() {
    if (isQuizActive) return; 

    const obj = document.createElement('div');
    obj.classList.add('falling-object', 'book'); 
    
    const gameContainerRect = fallingObjectsContainer.getBoundingClientRect();
    const isDesktop = window.innerWidth > 768;
    
    // Определяем размер объекта и скорость падения в зависимости от экрана
    const objectSizeVar = isDesktop ? '--object-size-desktop' : '--object-size-mobile';
    const objectSize = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(objectSizeVar));
    
    const randomX = Math.random() * (gameContainerRect.width - objectSize);

    obj.style.left = `${randomX}px`;
    obj.style.top = `-50px`; 

    fallingObjectsContainer.appendChild(obj);
    
    fallingObjects.push({
        element: obj,
        top: -50,
        fallSpeed: isDesktop ? (2 + Math.random() * 2) : (1.5 + Math.random() * 1.5) 
    });
}

function updateFallingObjects() {
    if (isQuizActive) {
        fallingObjects.forEach(obj => obj.element.classList.add('paused-fall'));
        return; 
    } else {
        fallingObjects.forEach(obj => obj.element.classList.remove('paused-fall'));
    }

    const gameContainerRect = fallingObjectsContainer.getBoundingClientRect();
    const gameHeight = gameContainerRect.height;
    
    // Получаем текущий размер объекта для расчета границ
    const isDesktop = window.innerWidth > 768;
    const objectSizeVar = isDesktop ? '--object-size-desktop' : '--object-size-mobile';
    const objectSize = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(objectSizeVar));

    fallingObjects = fallingObjects.filter(obj => {
        obj.top += obj.fallSpeed;
        obj.element.style.top = `${obj.top}px`;

        if (obj.top > gameHeight + objectSize) {
            obj.element.remove();
            return false; 
        }
        return true; 
    });
}

function animateObjectToScore(objElement) {
    const scoreRect = document.querySelector('.score-display').getBoundingClientRect();
    const objRect = objElement.getBoundingClientRect();
    
    // Расчет смещения к счетчику
    const dx = (scoreRect.left - objRect.left) + (scoreRect.width / 2) - (objRect.width / 2);
    const dy = (scoreRect.top - objRect.top) + (scoreRect.height / 2) - (objRect.height / 2);

    objElement.style.setProperty('--dx', `${dx}px`);
    objElement.style.setProperty('--dy', `${dy}px`);
    objElement.classList.remove('paused-fall'); 
    objElement.classList.add('flying');
    objElement.addEventListener('animationend', () => {
        objElement.remove();
    }, { once: true });
}

function animateObjectToGround(objElement) {
    objElement.classList.remove('paused-fall'); 
    objElement.classList.add('falling-bad');
    objElement.addEventListener('animationend', () => {
        objElement.remove();
    }, { once: true });
}


// --- 5. ИНИЦИАЛИЗАЦИЯ И МОБИЛЬНЫЕ КОНТРОЛЛЕРЫ ---

document.addEventListener('keydown', (event) => {
    if (event.code === 'Space' && !isGameRunning && !isQuizActive) {
        startGame();
    }
});

mobileStartBtn.addEventListener('click', () => {
    if (!isGameRunning && !isQuizActive) {
        startGame();
    }
});

// Изначально фон остановлен
backgroundOffice.classList.add('paused');

// Инициализация отображения на старте
if (window.innerWidth <= 768) {
    mobileStartBtn.style.display = 'block'; 
    questionText.textContent = "Нажмите TAP, чтобы начать!";
    answerBtns.forEach(btn => btn.style.display = 'none'); 
} else {
    mobileStartBtn.style.display = 'none'; 
    questionText.textContent = "Нажмите ПРОБЕЛ, чтобы начать!";
}

quizContainer.classList.add('active');