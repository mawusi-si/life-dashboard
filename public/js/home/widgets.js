import * as c from './cards.js';

// The usual order of Home. [id, name, icon, card]
export const WIDGETS = [
  ['verse', 'God first', 'faith', c.verseCard], ['steps', 'Steps', 'shoe', c.stepsCard], ['top', 'Top 3', 'star', (app) => c.topCard(app)], ['habits', 'Habits', 'habits', (app) => c.habitsCard(app)], ['cal', 'Clock and calendar', 'month', c.calendarCard],
  ['snap', 'Photo check-in', 'photo', c.photoCard], ['fast', 'Fasting timer', 'clock', c.fastCard], ['water', 'Water', 'drop', (app) => c.waterCard(app)], ['mood', 'Mood', 'smile', (app) => c.moodCard(app)], ['daily', 'Daily words', 'heart', c.dailyCard],
  ['coming', 'Coming up', 'week', c.comingCard], ['book', 'Book of the month', 'reading', c.bookCard], ['meals', 'Meals today', 'meals', c.mealsCard], ['cycle', 'Cycle', 'cycle', c.cycleCard], ['weight', 'Weight', 'scale', c.weightCard], ['glow', 'Glow score', 'glowup', c.glowCard],
  ['money', 'Money', 'money', c.moneyCard], ['clean', 'Around the house', 'homecare', c.choresCard], ['goals', 'Goals', 'goals', c.goalsCard], ['bake', 'Baking', 'baking', c.bakeCard], ['shares', 'My shares', 'insights', c.sharesCard],
].map(([id, name, icon, draw]) => ({ id, name, icon, draw }));
export const FIRST_SHOWN = 8;

// The saved order first. A card the order doesn't know yet keeps its usual place after its neighbour.
export function widgetOrder({ order = [] }) {
  const list = order.map((id) => WIDGETS.find((w) => w.id === id)).filter((w, i, a) => w && a.indexOf(w) === i);
  WIDGETS.forEach((w, i) => { if (!list.includes(w)) list.splice(i ? list.indexOf(WIDGETS[i - 1]) + 1 : 0, 0, w); });
  return list;
}
export const shownWidgets = (settings) => widgetOrder(settings).filter((w) => !settings.hide?.[w.id]);
