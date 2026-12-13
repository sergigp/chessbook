import type { RouteObject } from 'react-router';
import { BoardDemoScreen } from './screens/board-demo-screen';
import { LegacyRedirectScreen } from './screens/legacy-redirect-screen';
import { BuilderScreen } from './screens/builder-screen';
import { GamesScreen } from './screens/games-screen';
import { HomeScreen } from './screens/home-screen';
import { ImportScreen } from './screens/import-screen';
import { NotFoundScreen } from './screens/not-found-screen';
import { RouteErrorScreen } from './screens/route-error-screen';
import { OnboardingScreen } from './screens/onboarding-screen';
import { PracticeScreen } from './screens/practice-screen';
import { RepertoireOverviewScreen } from './screens/repertoire-overview-screen';
import { RepertoireSettingsScreen } from './screens/repertoire-settings-screen';
import { SettingsScreen } from './screens/settings-screen';
import { TrainScreen } from './screens/train-screen';
import { TreeScreen } from './screens/tree-screen';
import { OpeningsLandingScreen } from './screens/openings-landing-screen';
import { OpeningsLayout } from './components/openings/openings-layout';
import { GameScreen } from './screens/game-screen';
import { GamesLayout } from './components/games/games-layout';
import { AppLayout } from './components/app-layout';
import { legacyPaths, paths } from './routes';

/** Every screen renders inside the shell; unknown URLs and screen render errors too. */
export const appRoutes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <RouteErrorScreen />,
    children: [
      {
        errorElement: <RouteErrorScreen />,
        children: [
          { path: paths.home, element: <HomeScreen /> },
          { path: paths.onboarding, element: <OnboardingScreen /> },
          { path: paths.openings, element: <OpeningsLandingScreen /> },
          { path: paths.openingsPractice, element: <PracticeScreen /> },
          {
            element: <OpeningsLayout />,
            children: [
              { path: paths.repertoire, element: <RepertoireOverviewScreen /> },
              { path: paths.build, element: <BuilderScreen /> },
              { path: paths.practice, element: <PracticeScreen /> },
              { path: paths.tree, element: <TreeScreen /> },
              { path: paths.repertoireSettings, element: <RepertoireSettingsScreen /> },
              { path: paths.importInto, element: <ImportScreen /> },
            ],
          },
          {
            element: <GamesLayout />,
            children: [
              { path: paths.games, element: <GamesScreen /> },
              { path: paths.train, element: <TrainScreen /> },
            ],
          },
          { path: paths.game, element: <GameScreen /> },
          ...legacyPaths.map((path) => ({ path, element: <LegacyRedirectScreen /> })),
          { path: paths.repertoireSettings, element: <RepertoireSettingsScreen /> },
          { path: paths.importInto, element: <ImportScreen /> },
          { path: paths.practice, element: <PracticeScreen /> },
          {
            element: <GamesLayout />,
            children: [
              { path: paths.games, element: <GamesScreen /> },
              { path: paths.train, element: <TrainScreen /> },
            ],
          },
          { path: paths.settings, element: <SettingsScreen /> },
          { path: paths.boardDemo, element: <BoardDemoScreen /> },
          { path: '*', element: <NotFoundScreen /> },
        ],
      },
    ],
  },
];
