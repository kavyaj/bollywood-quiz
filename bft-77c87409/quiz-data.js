/* Every question in the BFT quiz. Edit this file to change a question, an answer or a coach.
   If a tile has "choices", its "answer" must match one of them exactly. After editing, run: node check.js */
const QUIZ = {
  meta: {
    title: "The BFT Quiz",
    subtitle: "Beauty World × Bukit Batok",
    intro: {
      sub: "Five categories, 10 to 50 points each. 10 points = 1 stub.",
      rule: "Hands up to answer. First hand the host sees goes first. Wrong answers cost nothing. Win a tile and you get one guess at the hidden drawing."
    }
  },
  boards: [
    {
      id: 1,
      title: "Round One",
      hiddenImage: "assets/hidden/round-1.jpg",
      hiddenImageAnswer: "Sonic the Hedgehog, drawn by Saj",
      columns: [
        {
          id: "c1",
          title: "Emoji Reps",
          instruction: "Name the exercise.",
          blurb: "Name the exercise from the emojis.",
          cells: [
            { points: 10, promptType: "emoji", prompt: "🫸🆙", answer: "Push-up" },
            { points: 20, promptType: "emoji", prompt: "⚔️🪢", answer: "Battle ropes" },
            { points: 30, promptType: "emoji", prompt: "🤼💀🏋️", answer: "Sumo deadlift" },
            { points: 40, promptType: "emoji", prompt: "⏪🪰", answer: "Reverse fly" },
            { points: 50, promptType: "emoji", prompt: "🔫🦵⬇️", answer: "Pistol squat", answerNote: "A squat on one leg" }
          ]
        },
        {
          id: "c2",
          title: "Too Close",
          instruction: "What is this?",
          blurb: "An extreme close-up of something in the studio. Name it.",
          cells: [
            { points: 10, promptType: "image", prompt: "assets/photos/close-3.jpg", answerImage: "assets/photos/close-3-full.jpg", answer: "Kettlebell" },
            { points: 20, promptType: "image", prompt: "assets/photos/close-2.jpg", answerImage: "assets/photos/close-2-full.jpg", answer: "Dumbbell" },
            { points: 30, promptType: "image", prompt: "assets/photos/close-1.jpg", answerImage: "assets/photos/close-1-full.jpg", answer: "Wall ball" },
            { points: 40, promptType: "image", prompt: "assets/photos/close-4.jpg", answerImage: "assets/photos/close-4-full.jpg", answer: "SkiErg" },
            { points: 50, promptType: "image", prompt: "assets/photos/close-5.jpg", answerImage: "assets/photos/close-5-full.jpg", answer: "Spray bottle" }
          ]
        },
        {
          id: "c3",
          title: "More Calories?",
          instruction: "Tell us which one has more calories.",
          blurb: "Two hawker dishes. Tell us which one has more calories.",
          cells: [
            { points: 10, promptType: "text", prompt: "Which has more calories?", choices: ["Char kway teow", "Popiah"], answer: "Char kway teow", answerNote: "About 745 kcal. A popiah is about 188." },
            { points: 20, promptType: "text", prompt: "Which has more calories?", choices: ["Ice kachang", "Chendol"], answer: "Chendol", answerNote: "About 593 kcal. Ice kachang is about 257. Worth it." },
            { points: 30, promptType: "text", prompt: "Which has more calories?", choices: ["Bak chor mee", "Mee siam"], answer: "Mee siam", answerNote: "About 694 kcal. Bak chor mee is about 511." },
            { points: 40, promptType: "text", prompt: "Which has more calories?", choices: ["Chicken rice", "Nasi lemak with egg"], answer: "Chicken rice", answerNote: "About 617 kcal. Nasi lemak with egg and ikan bilis is about 494." },
            { points: 50, promptType: "text", prompt: "Which has more calories?", choices: ["Pork satay with sauce", "1 egg prata"], answer: "Pork satay with sauce", answerNote: "About 427 kcal. One egg prata is about 288." }
          ]
        },
        {
          id: "c4",
          title: "Name That Sound",
          instruction: "What's making this sound?",
          blurb: "A few seconds of something in the gym. Tell us what's making the sound.",
          cells: [
            { points: 10, promptType: "audio", prompt: "assets/audio/gym-1.mp3", answer: "Skipping rope" },
            { points: 20, promptType: "audio", prompt: "assets/audio/gym-2.mp3", answer: "Racking a barbell" },
            { points: 30, promptType: "audio", prompt: "assets/audio/gym-3.mp3", answer: "Wall ball" },
            { points: 40, promptType: "audio", prompt: "assets/audio/gym-4.mp3", answer: "Row erg" },
            { points: 50, promptType: "audio", prompt: "assets/audio/gym-5.mp3", answer: "Treadmill" }
          ]
        },
        {
          id: "c5",
          title: "Fit Charades",
          instruction: "One actor, no talking. The actor and whoever guesses it both get the stubs.",
          blurb: "One person acts out a fitness word. The room shouts guesses. Actor and guesser both win.",
          cells: [
            { points: 10, promptType: "timer", seconds: 60, prompt: "Actor: take card 10", answer: "Protein shake" },
            { points: 20, promptType: "timer", seconds: 60, prompt: "Actor: take card 20", answer: "Hyrox" },
            { points: 30, promptType: "timer", seconds: 60, prompt: "Actor: take card 30", answer: "Handstand" },
            { points: 40, promptType: "timer", seconds: 60, prompt: "Actor: take card 40", answer: "Cheat meal" },
            { points: 50, promptType: "timer", seconds: 60, prompt: "Actor: take card 50", answer: "Personal best" }
          ]
        }
      ]
    },
    {
      id: 2,
      title: "Round Two",
      hiddenImage: "assets/hidden/round-2.jpg",
      hiddenImageAnswer: "Shin-chan, drawn by Kenny",
      columns: [
        {
          id: "c1",
          title: "Whiteboard Picasso",
          instruction: "Which workout is it? Bonus stub: which coach drew it?",
          blurb: "A real class whiteboard. Name the workout. Bonus stub for naming the coach who drew it.",
          cells: [
            { points: 10, promptType: "image", prompt: "assets/boards/board-1.jpg", choices: ["HIIT", "Strength", "Cardio Summit"], answer: "Strength", answerNote: "Drawn by Saj" },
            { points: 20, promptType: "image", prompt: "assets/boards/board-2.jpg", choices: ["Pump", "Power", "Hyper"], answer: "Power", answerNote: "Drawn by Emily" },
            { points: 30, promptType: "image", prompt: "assets/boards/board-3.jpg", choices: ["Power", "Shred", "Cardio Summit"], answer: "Cardio Summit", answerNote: "Drawn by Sri" },
            { points: 40, promptType: "image", prompt: "assets/boards/board-4.jpg", choices: ["Strength", "HIRT", "Hyper"], answer: "HIRT", answerNote: "Drawn by ShiYin, BFT Bukit Batok" },
            { points: 50, promptType: "image", prompt: "assets/boards/board-5.jpg", choices: ["HIIT", "Cardio U", "Shred"], answer: "HIIT", answerNote: "Drawn by Ken" }
          ]
        },
        {
          id: "c2",
          title: "Whose Shoes?",
          instruction: "Match the gym shoes to the coach.",
          blurb: "Match the gym shoes to the coach.",
          cells: [
            { points: 10, promptType: "image", prompt: "assets/photos/shoes-1.jpg", choices: ["Jay", "Meldon", "Saj"], answer: "Jay" },
            { points: 20, promptType: "image", prompt: "assets/photos/shoes-2.jpg", choices: ["Tracy", "Vivian", "Sherlyn"], answer: "Sherlyn" },
            { points: 30, promptType: "image", prompt: "assets/photos/shoes-3.jpg", choices: ["Han", "Ken", "Remus"], answer: "Ken" },
            { points: 40, promptType: "image", prompt: "assets/photos/shoes-4.jpg", choices: ["Emily", "Stephanie", "ShiYin"], answer: "Emily" },
            { points: 50, promptType: "image", prompt: "assets/photos/shoes-5.jpg", choices: ["Jace", "Kenny", "Sri"], answer: "Jace" }
          ]
        },
        {
          id: "c3",
          title: "Real or Made Up?",
          instruction: "Whole room: move left or right. Everyone who's right gets 1 stub.",
          blurb: "Is this a real exercise? The whole room moves left or right to vote.",
          payout: "1 each",
          cells: [
            { points: 10, promptType: "text", prompt: "Turkish get-up", choices: ["Real", "Made up"], answer: "Real", answerImage: "assets/moves/turkish-get-up.svg", answerNote: "Lie down holding a weight overhead, then stand up without lowering it." },
            { points: 20, promptType: "text", prompt: "Lisbon lunge", choices: ["Real", "Made up"], answer: "Made up", answerNote: "Please don't ask a coach to demonstrate." },
            { points: 30, promptType: "text", prompt: "Helsinki hinge", choices: ["Real", "Made up"], answer: "Made up", answerNote: "The hinge is real. Helsinki had nothing to do with it." },
            { points: 40, promptType: "text", prompt: "Jefferson curl", choices: ["Real", "Made up"], answer: "Real", answerImage: "assets/moves/jefferson-curl.svg", answerNote: "A slow, weighted roll-down through the spine." },
            { points: 50, promptType: "text", prompt: "Zottman curl", choices: ["Real", "Made up"], answer: "Real", answerImage: "assets/moves/zottman-curl.svg", answerNote: "Curl up with palms up, then lower with palms down." }
          ]
        },
        {
          id: "c4",
          title: "Gym Speak",
          instruction: "What does it stand for?",
          blurb: "A gym abbreviation. Tell us what it stands for.",
          cells: [
            { points: 10, promptType: "text", prompt: "AMRAP", answer: "As many reps (or rounds) as possible" },
            { points: 20, promptType: "text", prompt: "YGIG", answer: "You go, I go" },
            { points: 30, promptType: "text", prompt: "5RM", answer: "Five-rep max" },
            { points: 40, promptType: "text", prompt: "EMOM", answer: "Every minute on the minute" },
            { points: 50, promptType: "text", prompt: "RPE", answer: "Rate of perceived exertion" }
          ]
        },
        {
          id: "c5",
          title: "Muscle Match",
          instruction: "Which muscle does this exercise mainly work?",
          blurb: "You see an exercise and four muscles. Match it to the one it mainly works.",
          cells: [
            { points: 10, promptType: "text", prompt: "Push-up", picture: "assets/moves/push-up.svg", choices: ["Biceps", "Your ego", "Chest", "Calves"], answer: "Chest" },
            { points: 20, promptType: "text", prompt: "Hip thrust", picture: "assets/moves/hip-thrust.svg", choices: ["Glutes", "Lats", "Calves", "Triceps"], answer: "Glutes" },
            { points: 30, promptType: "text", prompt: "Romanian deadlift", picture: "assets/moves/romanian-deadlift.svg", choices: ["Chest", "Quads", "Triceps", "Hamstrings"], answer: "Hamstrings" },
            { points: 40, promptType: "text", prompt: "Lateral raise", picture: "assets/moves/lateral-raise.svg", choices: ["Lats", "Shoulders", "Chest", "Triceps"], answer: "Shoulders" },
            { points: 50, promptType: "text", prompt: "Copenhagen plank", picture: "assets/moves/copenhagen-plank.svg", choices: ["Your will to live", "Calves", "Inner thighs", "Denmark"], answer: "Inner thighs", answerNote: "Also called the adductors" }
          ]
        }
      ]
    },
    {
      id: 3,
      title: "Round Three",
      hiddenImage: "assets/hidden/round-3.jpg",
      hiddenImageAnswer: "Pikachu (the buff one), drawn by Meldon",
      columns: [
        {
          id: "c1",
          title: "Anagram Sprint",
          instruction: "Unscramble the gym word.",
          blurb: "A scrambled gym word. Unscramble it.",
          cells: [
            { points: 10, promptType: "text", prompt: "TUQSA", answer: "Squat" },
            { points: 20, promptType: "text", prompt: "KLANP", answer: "Plank" },
            { points: 30, promptType: "text", prompt: "HNCURC", answer: "Crunch" },
            { points: 40, promptType: "text", prompt: "CHANTS", answer: "Snatch" },
            { points: 50, promptType: "text", prompt: "PRICEST", answer: "Triceps" }
          ]
        },
        {
          id: "c2",
          title: "Baby Coach",
          instruction: "Which coach is this?",
          blurb: "Match the childhood photo to the coach.",
          cells: [
            { points: 10, promptType: "image", prompt: "assets/photos/baby-1.jpg", choices: ["Kenny", "Jace", "Han"], answer: "Kenny" },
            { points: 20, promptType: "image", prompt: "assets/photos/baby-2.jpg", choices: ["Emily", "Vivian", "Tracy"], answer: "Vivian" },
            { points: 30, promptType: "image", prompt: "assets/photos/baby-3.jpg", choices: ["Saj", "Remus", "Sri"], answer: "Sri" },
            { points: 40, promptType: "image", prompt: "assets/photos/baby-4.jpg", choices: ["ShiYin", "Sherlyn", "Stephanie"], answer: "ShiYin" },
            { points: 50, promptType: "image", prompt: "assets/photos/baby-5.jpg", choices: ["Meldon", "Jay", "Ken"], answer: "Jay" }
          ]
        },
        {
          id: "c3",
          title: "Body Clock",
          instruction: "Whole room, eyes shut. Raise your hand when you think time is up. Last hand up before the buzzer wins.",
          blurb: "Eyes shut. Raise your hand when you think time is up. Last hand up before the buzzer wins.",
          cells: [
            { points: 10, promptType: "timer", seconds: 15, hiddenClock: true, prompt: "15 seconds", answer: "Last hand up before the buzzer" },
            { points: 20, promptType: "timer", seconds: 30, hiddenClock: true, prompt: "30 seconds", answer: "Last hand up before the buzzer" },
            { points: 30, promptType: "timer", seconds: 45, hiddenClock: true, prompt: "45 seconds", answer: "Last hand up before the buzzer" },
            { points: 40, promptType: "timer", seconds: 60, hiddenClock: true, prompt: "60 seconds", answer: "Last hand up before the buzzer" },
            { points: 50, promptType: "timer", seconds: 75, hiddenClock: true, prompt: "75 seconds", answer: "Last hand up before the buzzer" }
          ]
        },
        {
          id: "c4",
          title: "Beat the Clock",
          instruction: "One person, 10 seconds. Name all 5 to win.",
          blurb: "One person gets 10 seconds to name 5 things.",
          cells: [
            { points: 10, promptType: "timer", seconds: 10, prompt: "Name 5 fruits", answer: "Any 5 fruits" },
            { points: 20, promptType: "timer", seconds: 10, prompt: "Name 5 exercises that need no equipment", answer: "Any 5 the coaches accept", answerNote: "Squat, push-up, plank, burpee, lunge, sit-up…" },
            { points: 30, promptType: "timer", seconds: 10, prompt: "Name 5 Downtown Line stations", answer: "Any 5 on the blue line", answerNote: "Bukit Panjang, Cashew, Hillview, Hume, Beauty World, King Albert Park…" },
            { points: 40, promptType: "timer", seconds: 10, prompt: "Name 5 capital cities starting with B", answer: "Any 5 of these", answerNote: "Bangkok, Beijing, Berlin, Brussels, Budapest, Bucharest, Buenos Aires, Baghdad, Bogotá, Bern…" },
            { points: 50, promptType: "timer", seconds: 10, prompt: "Name 5 countries ending in “land”", answer: "Any 5 of these", answerNote: "Thailand, Finland, Iceland, Ireland, Poland, Switzerland, New Zealand…" }
          ]
        },
        {
          id: "c5",
          title: "This Room",
          instruction: "Five people guess a number. Then count hands. Closest wins.",
          blurb: "Five people guess how many hands will go up. Closest wins.",
          cells: [
            { points: 10, promptType: "text", prompt: "How many people here can whistle?", answer: "Count the hands!" },
            { points: 20, promptType: "text", prompt: "How many people here have trained at both studios?", answer: "Count the hands!" },
            { points: 30, promptType: "text", prompt: "How many people here were born in January?", answer: "Count the hands!" },
            { points: 40, promptType: "text", prompt: "How many people here worked out on New Year's Day?", answer: "Count the hands!" },
            { points: 50, promptType: "text", prompt: "How many people here have already broken a New Year's resolution?", answer: "Count the hands!" }
          ]
        }
      ]
    }
  ]
};
