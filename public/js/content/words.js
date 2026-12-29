export const MOODS = { joyful: 'Joyful', grateful: 'Grateful', calm: 'Calm', okay: 'Okay', tired: 'Tired', sad: 'Sad', stressed: 'Stressed', unwell: 'Unwell' };

export const MOOD_COLOURS = { joyful: '#F2B33D', grateful: '#E8578A', calm: '#4FB598', okay: '#7DA845', tired: '#8A6FD6', sad: '#5B93DB', stressed: '#E07B52', unwell: '#9A8C86' };

// [greeting, line under it]. {n} becomes the name.
export const GREETINGS = {
  morning: [['Morning, {n}', 'Stretch that long neck first'], ['Hello, sunshine', 'The day saved you a seat'], ['Up you get, {n}', 'Small steps, tall dreams'], ['Good morning, {n}', 'Water, light, then everything else'], ['A new page, {n}', 'Write one good line on it'], ['Rise gently', 'Nobody ever hurried a giraffe']],
  afternoon: [['Hi again, {n}', 'Halfway is a lovely place to breathe'], ['Good afternoon, {n}', 'Have you had some water?'], ['Still going, {n}', 'Look how much is behind you'], ['Hey you', 'Eat something green, or something fun'], ['Keep your head high', 'The view is better up there'], ['Afternoon, lovely', 'One thing at a time is plenty']],
  evening: [['Good evening, {n}', 'You can put the day down now'], ['Well done, {n}', 'Whatever got finished was enough'], ['Slow down, {n}', 'Soft lights, warm drink, early bed'], ['Evening, {n}', 'What made you smile today?'], ['Home time', 'Even giraffes fold their legs to rest'], ['That’s today, {n}', 'Keep the good bits, leave the rest']],
  night: [['Still up, {n}?', 'Tomorrow will wait for you'], ['Quiet hours', 'Rest counts as doing something'], ['Goodnight, {n}', 'The stars have the late shift'], ['Hush now, {n}', 'Close the tabs, close your eyes']],
};
export const partOfDay = (hour) => (hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 22 ? 'evening' : 'night');

export const AFFIRMATIONS = ['I can begin again at any hour.', 'My pace is a good pace.', 'I am allowed to take up space.', 'Rest helps me grow.', 'I keep the promises I make to myself.', 'I can do hard things gently.', 'I am more than what I get done.', 'My body deserves kindness today.', 'I notice good things, and they add up.', 'I can say no and still be loving.', 'There is room for me here.', 'I trust the slow work.',
  'I learn something every time I try.', 'I carry peace into the room.', 'What is meant for me will not need me to shrink.', 'I choose calm over hurry.', 'I am proud of quiet progress.', 'Asking for help is strong.', 'I speak to myself like a friend.', 'I am loved on ordinary days too.', 'I stand tall in who I am.', 'My joy does not need a reason.', 'I let go of what I cannot carry.', 'Today needs only today’s strength.',
  'I am building a life that fits me.', 'I give my best, and my best changes.', 'I forgive myself for yesterday.', 'I have come further than I think.', 'Good things can be simple.', 'I make space for wonder.'];

export const RESET = ['Look back at the week', 'Clear my bag and desk', 'Check the money', 'Plan the meals', 'Lay out Monday’s clothes', 'Choose one focus', 'Rest without guilt'];

export const BAKES = [['Lemon drizzle loaf', 'Bright and sharp for a new year'], ['Chocolate hearts', 'Make extra and give them away'], ['Banana bread', 'For the bananas nobody ate'], ['Hot cross buns', 'Slow dough, spicy kitchen'], ['Coconut macaroons', 'Four things, one bowl'], ['Strawberry shortcakes', 'Best eaten outside'], ['Mango upside-down cake', 'Sticky, golden, worth it'], ['Peanut butter cookies', 'Press them with a fork'], ['Apple crumble bars', 'Smells like a new term'], ['Ginger cake', 'Better on the second day'], ['Cinnamon rolls', 'A morning project'], ['Shortbread stars', 'Tie them with ribbon']];

export const HABIT_COLOURS = ['#E8578A', '#F2B33D', '#4FB598', '#5B93DB', '#8A6FD6', '#E07B52', '#B0679A', '#7DA845'];
export const STICKY_COLOURS = ['#FFE9AE', '#FFD3E0', '#CDEFD9', '#D3E9FF', '#E3D9FF'];
export const PHASES = {
  period: { name: 'Period', colour: '#E0607E', line: 'Rest more and keep warm.' }, follicular: { name: 'Follicular', colour: '#4FB598', line: 'Energy often builds from here.' },
  ovulation: { name: 'Ovulation', colour: '#F2B33D', line: 'Often the brightest days.' }, luteal: { name: 'Luteal', colour: '#8A6FD6', line: 'Slower days may help.' },
};
export const EVENT_KINDS = { event: ['Event', '#E8578A'], appointment: ['Appointment', '#5B93DB'], birthday: ['Birthday', '#F2B33D'], tennis: ['Tennis', '#7DA845'], trip: ['Trip', '#8A6FD6'], imported: ['Calendar', '#4FB598'], bill: ['Bill', '#E07B52'] };
