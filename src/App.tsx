/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppProvider, useApp } from './store/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ToastStack } from './components/ui/Primitives';
import { HomeFeed } from './components/feed/HomeFeed';
import { RacingSection } from './components/racing/RacingSection';
import { RidesSection } from './components/rides/RidesSection';
import { PeopleSection } from './components/people/PeopleSection';
import { GroupsSection } from './components/groups/GroupsSection';
import { MyCyclingSection } from './components/mycycling/MyCyclingSection';
import { ProfileSection } from './components/profile/ProfileSection';
import { NotificationsPanel } from './components/social/NotificationsPanel';
import { MessagesPanel } from './components/social/MessagesPanel';

function AppRouter() {
  const { nav, toasts, dismissToast } = useApp();

  return (
    <>
      <AppShell>
        {nav.activeSection === 'home' && <HomeFeed />}
        {nav.activeSection === 'racing' && <RacingSection />}
        {nav.activeSection === 'rides' && <RidesSection />}
        {nav.activeSection === 'people' && <PeopleSection />}
        {nav.activeSection === 'groups' && <GroupsSection />}
        {nav.activeSection === 'my-cycling' && <MyCyclingSection />}
        {nav.activeSection === 'profile' && <ProfileSection />}
        {nav.activeSection === 'notifications' && <NotificationsPanel />}
        {nav.activeSection === 'messages' && <MessagesPanel />}
      </AppShell>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
