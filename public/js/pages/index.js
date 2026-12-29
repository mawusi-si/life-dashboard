import { h } from '../ui/dom.js';
import { pageName } from '../frame/nav.js';
import { monthPage, yearPage } from './calendars.js';
import { cyclePage, fitnessPage } from './body.js';
import { editPage } from './edit.js';
import { faithPage } from './faith.js';
import { glowupPage } from './glowup.js';
import { goalsPage, journalPage } from './goals.js';
import { habitsPage, routinesPage } from './habits.js';
import { homePage } from './home.js';
import { bakingPage, homecarePage } from './house.js';
import { insightsPage, wrappedPage } from './insights.js';
import { LISTS, listPage, ownTab } from './lists.js';
import { mealsPage } from './meals.js';
import { moneyPage } from './money.js';
import { libraryPage, readingPage } from './reading.js';
import { setupPage } from './setup.js';
import { pageTop } from './shared.js';
import { tasksPage } from './tasks.js';
import { todayPage } from './today.js';
import { weekPage } from './week.js';

export const PAGES = { home: homePage, edit: editPage, setup: setupPage, today: todayPage, week: weekPage, month: monthPage, year: yearPage, tasks: tasksPage, faith: faithPage, reading: readingPage, library: libraryPage,
  habits: habitsPage, routines: routinesPage, glowup: glowupPage, fitness: fitnessPage, cycle: cyclePage,
  money: moneyPage, meals: mealsPage, homecare: homecarePage, baking: bakingPage, goals: goalsPage, journal: journalPage, insights: insightsPage, wrapped: wrappedPage };
for (const [id, list] of Object.entries(LISTS)) PAGES[id] = (app) => listPage(app, id, list);

const soonPage = (app) => [pageTop(app, pageName(app), 'Not built yet', 'calm'), h('div.wrap', h('section.card', h('p', 'This page is still being built. Everything you log from Home and Quick add is already saved for it.')))];

export function pageFor(app) {
  const { view } = app.ui, id = view.startsWith('tab-') && view.slice(4), section = id && app.world().settings.sections?.[id];
  if (section) return () => ownTab(app, id, section);
  return Object.hasOwn(PAGES, view) ? PAGES[view] : app.ui.view && pageName(app) !== 'Home' ? soonPage : PAGES.home;
}
