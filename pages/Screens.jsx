import React from 'react';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useAuth from '../hooks/useAuth';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import AnimatedTabIcon from '../components/Common/AnimatedTabIcon';
import {
	TabTransitionProvider,
	withAnimatedTabScene,
} from '../components/Common/AnimatedTabScene';
import ScreenLoading from '../components/Common/ScreenLoading';
import GameList from '../components/Game/GameList';
import GameScoringScreen from '../components/Game/GameScoringScreen';
import TournamentLogin from '../components/Tournament/TournamentLogin';
import ForgotPasswordScreen from '../components/Account/ForgotPasswordScreen';
import AccountRegister from '../components/Tournament/AccountRegister';
import TournamentCode from '../components/Tournament/TournamentCode';
import JoinTournamentScreen from '../components/Tournament/JoinTournamentScreen';
import Home from '../components/Core/Home';
import HomeDashboard from '../components/Core/HomeDashboard';
import QuickGameLobby from '../components/QuickGame/QuickGameLobby';
import LeagueGamesListScreen from '../components/League/LeagueGamesListScreen';
import LeagueGameLobby from '../components/League/LeagueGameLobby';
import TrainingHome from '../components/Training/TrainingHome';
import TrainingStartScreen from '../components/Training/TrainingStartScreen';
import TrainingSectionScreen from '../components/Training/TrainingSectionScreen';
import TrainingCatalogScreen from '../components/Training/TrainingCatalogScreen';
import TrainingFavoritesScreen from '../components/Training/TrainingFavoritesScreen';
import TrainingDefinitionScreen from '../components/Training/TrainingDefinitionScreen';
import TrainingExerciseScreen from '../components/Training/TrainingExerciseScreen';
import TrainingPlanScreen from '../components/Training/TrainingPlanScreen';
import TrainingChallengeScreen from '../components/Training/TrainingChallengeScreen';
import TrainingEventScreen from '../components/Training/TrainingEventScreen';
import TrainingHistoryScreen from '../components/Training/TrainingHistoryScreen';
import TrainingHistoryDetailScreen from '../components/Training/TrainingHistoryDetailScreen';
import TrainingAnalysisScreen from '../components/Training/TrainingAnalysisScreen';
import TrainingRecordsScreen from '../components/Training/TrainingRecordsScreen';
import TrainingMedalsScreen from '../components/Training/TrainingMedalsScreen';
import TrainingProgressScreen from '../components/Training/TrainingProgressScreen';
import TrainingSessionSync from '../components/Training/TrainingSessionSync';
import TrainingMatchSetup from '../components/QuickGame/TrainingMatchSetup';
import CreateTournamentScreen from '../components/Tournament/CreateTournamentScreen';
import OrganizationFormScreen from '../components/Competitions/OrganizationFormScreen';
import SeasonFormScreen from '../components/Competitions/SeasonFormScreen';
import PeopleManageScreen from '../components/Competitions/PeopleManageScreen';
import ConfirmActionScreen from '../components/Competitions/ConfirmActionScreen';
import PlayoffFormatsScreen from '../components/Competitions/PlayoffFormatsScreen';
import TournamentSetupScreen from '../components/Tournament/TournamentSetupScreen';
import { PeoplePanelProvider, usePeoplePanel } from '../components/Friends/PeoplePanel';
import InvitationsScreen from '../components/Invitations/InvitationsScreen';
import PlayerProfileScreen from '../components/PlayerProfile/PlayerProfileScreen';
import CompareBadgesScreen from '../components/PlayerProfile/CompareBadgesScreen';
import EditPlayerProfileScreen from '../components/PlayerProfile/EditPlayerProfileScreen';
import GameDetailScreen from '../components/Game/GameDetailScreen';
import AccountScreen from '../components/Account/AccountScreen';
import MyCompetitionsScreen from '../components/Account/MyCompetitionsScreen';
import ChangePasswordScreen from '../components/Account/ChangePasswordScreen';
import DeleteAccountScreen from '../components/Account/DeleteAccountScreen';
import BlockedUsersScreen from '../components/Account/BlockedUsersScreen';
import FeedSettingsScreen from '../components/Account/FeedSettingsScreen';
import DevScreenMapScreen from '../components/Dev/DevScreenMapScreen';
import CompetitionsScreen from '../components/Competitions/CompetitionsScreen';
import OrganizationsListScreen from '../components/Competitions/OrganizationsListScreen';
import SeasonsListScreen from '../components/Competitions/SeasonsListScreen';
import TournamentsListScreen from '../components/Competitions/TournamentsListScreen';
import OrganizationDetailScreen from '../components/Competitions/OrganizationDetailScreen';
import LeagueDetailScreen from '../components/Competitions/LeagueDetailScreen';
import LeagueDivisionDetailScreen from '../components/Competitions/LeagueDivisionDetailScreen';
import LeagueSeasonDetailScreen from '../components/Competitions/LeagueSeasonDetailScreen';
import SeasonDetailScreen from '../components/Competitions/SeasonDetailScreen';
import TournamentDetailScreen from '../components/Competitions/TournamentDetailScreen';
import HeaderTitle from '../components/Common/HeaderTitle';
import AccountMenuButton from '../components/Common/AccountMenuButton';
import LogoutButton from '../components/Common/LogoutButton';
import LoginButton from '../components/Common/LoginButton';
import TournamentScoringLeaveButton, {
	TournamentRefereeExitButton,
} from '../components/Game/TournamentScoringLeaveButton';
import { colors } from '../theme/colors';
import { scaleSize } from '../theme/uiScale';

const RootStack = createNativeStackNavigator();
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const headerOptions = {
	headerStyle: { backgroundColor: colors.bg },
	headerTintColor: colors.accent,
	headerTitleAlign: 'left',
	headerTitleContainerStyle: { paddingHorizontal: 0 },
};

function tabIcon(name) {
	return ({ color, size, focused }) => (
		<AnimatedTabIcon name={name} color={color} size={size} focused={focused} />
	);
}

function competitionManageScreens() {
	return (
		<>
			<Stack.Screen name="OrganizationForm" component={OrganizationFormScreen} options={{ title: 'Organizacja' }} />
			<Stack.Screen name="SeasonForm" component={SeasonFormScreen} options={{ title: 'Sezon' }} />
			<Stack.Screen name="PeopleManage" component={PeopleManageScreen} options={{ title: 'Ludzie' }} />
			<Stack.Screen name="ConfirmAction" component={ConfirmActionScreen} options={{ title: 'Potwierdzenie' }} />
			<Stack.Screen name="PlayoffFormats" component={PlayoffFormatsScreen} options={{ title: 'Format rund' }} />
		</>
	);
}

const stackScreenOptions = {
	...headerOptions,
	headerTitle: (props) => <HeaderTitle {...props} />,
	headerRight: () => <AccountMenuButton />,
	contentStyle: { backgroundColor: colors.bg },
};

function GrajStack() {
	return (
		<Stack.Navigator screenOptions={stackScreenOptions}>
			<Stack.Screen name="GrajHome" component={Home} />
			<Stack.Screen name="TrainingHome" component={TrainingHome} />
			<Stack.Screen name="TrainingStart" component={TrainingStartScreen} options={{ title: 'Rozpocznij trening' }} />
			<Stack.Screen name="TrainingSection" component={TrainingSectionScreen} />
			<Stack.Screen name="TrainingCatalog" component={TrainingCatalogScreen} />
			<Stack.Screen name="TrainingFavorites" component={TrainingFavoritesScreen} />
			<Stack.Screen name="TrainingDefinition" component={TrainingDefinitionScreen} />
			<Stack.Screen name="TrainingExercise" component={TrainingExerciseScreen} />
			<Stack.Screen name="TrainingChallenge" component={TrainingChallengeScreen} options={{ title: 'Wyzwanie' }} />
			<Stack.Screen name="TrainingEvent" component={TrainingEventScreen} options={{ title: 'Event' }} />
			<Stack.Screen name="TrainingPlan" component={TrainingPlanScreen} options={{ title: 'Plan' }} />
			<Stack.Screen name="TrainingProgress" component={TrainingProgressScreen} options={{ title: 'Postępy' }} />
			<Stack.Screen name="TrainingHistory" component={TrainingHistoryScreen} options={{ title: 'Moje treningi' }} />
			<Stack.Screen name="TrainingHistoryDetail" component={TrainingHistoryDetailScreen} options={{ title: 'Szczegóły' }} />
			<Stack.Screen name="TrainingAnalysis" component={TrainingAnalysisScreen} options={{ title: 'Analiza zawodnika' }} />
			<Stack.Screen name="TrainingRecords" component={TrainingRecordsScreen} options={{ title: 'Moje rekordy' }} />
			<Stack.Screen name="TrainingMedals" component={TrainingMedalsScreen} options={{ title: 'Medale' }} />
			<Stack.Screen name="TrainingMatchSetup" component={TrainingMatchSetup} />
			<Stack.Screen name="QuickGameLobby" component={QuickGameLobby} />
			<Stack.Screen
				name="LeagueGames"
				component={LeagueGamesListScreen}
				options={{ title: 'Mecze ligowe' }}
			/>
			<Stack.Screen
				name="LeagueGameLobby"
				component={LeagueGameLobby}
				options={{ title: 'Lobby ligowe' }}
			/>
			<Stack.Screen name="TournamentCode" component={TournamentCode} />
			<Stack.Screen name="JoinTournament" component={JoinTournamentScreen} />
			<Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
			<Stack.Screen name="CompareBadges" component={CompareBadgesScreen} options={{ title: 'Porównanie odznaczeń' }} />
			<Stack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
			<Stack.Screen
				name="EditPlayerProfile"
				component={EditPlayerProfileScreen}
				options={{ title: 'Edycja profilu' }}
			/>
			<Stack.Screen name="GameDetail" component={GameDetailScreen} />
			<Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Nowy turniej' }} />
			{competitionManageScreens()}
			<Stack.Screen name="TournamentSetup" component={TournamentSetupScreen} options={{ title: 'Start turnieju' }} />
			<Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} />
		</Stack.Navigator>
	);
}

function RozgrywkiStack() {
	return (
		<Stack.Navigator screenOptions={stackScreenOptions}>
			<Stack.Screen name="RozgrywkiHome" component={CompetitionsScreen} />
			<Stack.Screen name="OrganizationsList" component={OrganizationsListScreen} />
			<Stack.Screen name="SeasonsList" component={SeasonsListScreen} />
			<Stack.Screen name="TournamentsList" component={TournamentsListScreen} />
			<Stack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
			<Stack.Screen name="LeagueDetail" component={LeagueDetailScreen} />
			<Stack.Screen name="LeagueDivisionDetail" component={LeagueDivisionDetailScreen} />
			<Stack.Screen name="LeagueSeasonDetail" component={LeagueSeasonDetailScreen} />
			<Stack.Screen name="SeasonDetail" component={SeasonDetailScreen} />
			<Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} />
			<Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
			<Stack.Screen name="CompareBadges" component={CompareBadgesScreen} options={{ title: 'Porównanie odznaczeń' }} />
			<Stack.Screen
				name="EditPlayerProfile"
				component={EditPlayerProfileScreen}
				options={{ title: 'Edycja profilu' }}
			/>
			<Stack.Screen name="GameDetail" component={GameDetailScreen} />
			<Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Nowy turniej' }} />
			{competitionManageScreens()}
			<Stack.Screen name="TournamentSetup" component={TournamentSetupScreen} options={{ title: 'Start turnieju' }} />
		</Stack.Navigator>
	);
}

function ZaproszeniaStack() {
	return (
		<Stack.Navigator screenOptions={stackScreenOptions}>
			<Stack.Screen name="ZaproszeniaHome" component={InvitationsScreen} />
			<Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
			<Stack.Screen name="CompareBadges" component={CompareBadgesScreen} options={{ title: 'Porównanie odznaczeń' }} />
			<Stack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
			<Stack.Screen
				name="EditPlayerProfile"
				component={EditPlayerProfileScreen}
				options={{ title: 'Edycja profilu' }}
			/>
			<Stack.Screen name="GameDetail" component={GameDetailScreen} />
			<Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Nowy turniej' }} />
			{competitionManageScreens()}
			<Stack.Screen name="TournamentSetup" component={TournamentSetupScreen} options={{ title: 'Start turnieju' }} />
			<Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} />
		</Stack.Navigator>
	);
}

function KontoStack() {
	return (
		<Stack.Navigator screenOptions={stackScreenOptions}>
			<Stack.Screen name="KontoHome" component={AccountScreen} />
			<Stack.Screen
				name="MyCompetitions"
				component={MyCompetitionsScreen}
				options={{ title: 'Gdzie gram' }}
			/>
			<Stack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
			<Stack.Screen name="LeagueDetail" component={LeagueDetailScreen} />
			<Stack.Screen name="LeagueDivisionDetail" component={LeagueDivisionDetailScreen} />
			<Stack.Screen name="LeagueSeasonDetail" component={LeagueSeasonDetailScreen} />
			<Stack.Screen name="SeasonDetail" component={SeasonDetailScreen} />
			<Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} />
			<Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
			<Stack.Screen name="CompareBadges" component={CompareBadgesScreen} options={{ title: 'Porównanie odznaczeń' }} />
			<Stack.Screen
				name="EditPlayerProfile"
				component={EditPlayerProfileScreen}
				options={{ title: 'Edycja profilu' }}
			/>
			<Stack.Screen name="GameDetail" component={GameDetailScreen} />
			<Stack.Screen
				name="ChangePassword"
				component={ChangePasswordScreen}
				options={{ title: 'Zmień hasło' }}
			/>
			<Stack.Screen
				name="DeleteAccount"
				component={DeleteAccountScreen}
				options={{ title: 'Usuń konto' }}
			/>
			<Stack.Screen
				name="BlockedUsers"
				component={BlockedUsersScreen}
				options={{ title: 'Zablokowani' }}
			/>
			<Stack.Screen
				name="FeedSettings"
				component={FeedSettingsScreen}
				options={{ title: 'Tablica' }}
			/>
			{typeof __DEV__ !== 'undefined' && __DEV__ ? (
				<Stack.Screen
					name="DevScreenMap"
					component={DevScreenMapScreen}
					options={{ title: 'Dev · Mapa ekranów' }}
				/>
			) : null}
			<Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Nowy turniej' }} />
			{competitionManageScreens()}
			<Stack.Screen name="TournamentSetup" component={TournamentSetupScreen} options={{ title: 'Start turnieju' }} />
		</Stack.Navigator>
	);
}

function FeedStack() {
	return (
		<Stack.Navigator screenOptions={stackScreenOptions}>
			<Stack.Screen
				name="HomeDashboard"
				component={HomeDashboard}
				options={{ headerBackVisible: false, title: '' }}
			/>
			<Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
			<Stack.Screen name="CompareBadges" component={CompareBadgesScreen} options={{ title: 'Porównanie odznaczeń' }} />
			<Stack.Screen name="GameDetail" component={GameDetailScreen} />
			<Stack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
			<Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Nowy turniej' }} />
			{competitionManageScreens()}
			<Stack.Screen name="TournamentSetup" component={TournamentSetupScreen} options={{ title: 'Start turnieju' }} />
			<Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} />
		</Stack.Navigator>
	);
}

const GrajTab = withAnimatedTabScene(GrajStack, { tabName: 'Graj' });
const RozgrywkiTab = withAnimatedTabScene(RozgrywkiStack, { tabName: 'Rozgrywki' });
const ZaproszeniaTab = withAnimatedTabScene(ZaproszeniaStack, { tabName: 'Zaproszenia' });
const KontoTab = withAnimatedTabScene(KontoStack, { tabName: 'Konto' });

function FriendsTabPlaceholder() {
	return null;
}

function FriendsTabIcon({ color, size }) {
	const { peoplePanelOpen } = usePeoplePanel();
	return (
		<AnimatedTabIcon
			name="people-outline"
			color={peoplePanelOpen ? colors.accent : color}
			size={size}
			focused={peoplePanelOpen}
		/>
	);
}

function FriendsTabLabel({ color }) {
	const { peoplePanelOpen } = usePeoplePanel();
	return (
		<Text
			style={{
				color: peoplePanelOpen ? colors.accent : color,
				fontSize: scaleSize(12),
				fontWeight: '600',
			}}
		>
			Znajomi
		</Text>
	);
}

/** Dolny pasek: Graj / Rozgrywki / Znajomi / Zaproszenia / Konto. Znajomi otwierają panel, nie osobny ekran. Tablica bańki jest ukrytym pierwszym ekranem. */
function UserMainTabs() {
	return (
		<TabTransitionProvider>
			<PeoplePanelProvider>
				<TrainingSessionSync />
				<UserMainTabsNavigator />
			</PeoplePanelProvider>
		</TabTransitionProvider>
	);
}

function UserMainTabsNavigator() {
	const insets = useSafeAreaInsets();
	const { peoplePanelOpen, openPeoplePanel, closePeoplePanel } = usePeoplePanel();

	return (
		<Tab.Navigator
			id="UserMainTabs"
			initialRouteName="Home"
			screenOptions={{
				headerShown: false,
				tabBarStyle: {
					backgroundColor: colors.bg,
					borderTopColor: colors.border,
					borderTopWidth: 1,
					paddingTop: scaleSize(4),
				},
				tabBarSafeAreaInsets: { bottom: insets.bottom + scaleSize(6) },
				tabBarActiveTintColor: colors.accent,
				tabBarInactiveTintColor: colors.textMuted,
				tabBarLabelStyle: {
					fontSize: scaleSize(12),
					fontWeight: '600',
				},
			}}
		>
			<Tab.Screen
				name="Home"
				component={FeedStack}
				options={{
					tabBarButton: () => null,
					tabBarItemStyle: { display: 'none', width: 0 },
				}}
			/>
			<Tab.Screen
				name="Graj"
				component={GrajTab}
				options={{
					tabBarLabel: 'Graj',
					tabBarIcon: tabIcon('play-circle-outline'),
				}}
			/>
			<Tab.Screen
				name="Rozgrywki"
				component={RozgrywkiTab}
				options={{
					tabBarLabel: 'Rozgrywki',
					tabBarIcon: tabIcon('trophy-outline'),
				}}
			/>
			<Tab.Screen
				name="Znajomi"
				component={FriendsTabPlaceholder}
				listeners={{
					tabPress: (event) => {
						event.preventDefault();
						if (peoplePanelOpen) {
							closePeoplePanel();
						} else {
							openPeoplePanel();
						}
					},
				}}
				options={{
					tabBarLabel: FriendsTabLabel,
					tabBarIcon: FriendsTabIcon,
				}}
			/>
			<Tab.Screen
				name="Zaproszenia"
				component={ZaproszeniaTab}
				options={{
					tabBarLabel: 'Zaproszenia',
					tabBarIcon: tabIcon('mail-outline'),
				}}
			/>
			<Tab.Screen
				name="Konto"
				component={KontoTab}
				options={{
					tabBarLabel: 'Konto',
					tabBarIcon: tabIcon('person-outline'),
				}}
			/>
		</Tab.Navigator>
	);
}

const Screens = () => {
	const { auth, authLoading } = useAuth();
	const insets = useSafeAreaInsets();
	const bottomPad = Math.max(insets.bottom, scaleSize(10));
	const paddedContent = { backgroundColor: colors.bg, paddingBottom: bottomPad };

	if (authLoading) {
		return <ScreenLoading />;
	}

	// Niezalogowany: Home = widok gry (bez dolnego paska)
	if (!auth?.accessToken) {
		return (
			<RootStack.Navigator
				key="guest"
				initialRouteName="Home"
				screenOptions={{ contentStyle: paddedContent }}
			>
				<RootStack.Screen
					name="Home"
					component={Home}
					options={{
						...headerOptions,
						headerTitle: (props) => <HeaderTitle {...props} />,
						headerRight: () => <LoginButton />,
					}}
				/>
				<RootStack.Screen
					name="AccountLogin"
					component={TournamentLogin}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="ForgotPassword"
					component={ForgotPasswordScreen}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="AccountRegister"
					component={AccountRegister}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="TournamentCode"
					component={TournamentCode}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="JoinTournament"
					component={JoinTournamentScreen}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="QuickGameLobby"
					component={QuickGameLobby}
					options={{
						...headerOptions,
						headerTitle: (props) => <HeaderTitle {...props} />,
						headerRight: () => <LoginButton />,
					}}
				/>
				<RootStack.Screen
					name="TrainingMatchSetup"
					component={TrainingMatchSetup}
					options={{ ...headerOptions, headerTitle: (props) => <HeaderTitle {...props} /> }}
				/>
				<RootStack.Screen
					name="GameScoring"
					component={GameScoringScreen}
					options={{
						...headerOptions,
						headerTitle: (props) => <HeaderTitle {...props} />,
						// Bottom inset obsługuje GameScoringScreen — bez podwójnego paddingu.
						contentStyle: { backgroundColor: colors.bg },
					}}
				/>
			</RootStack.Navigator>
		);
	}

	// Zalogowany na konto: taby z zagnieżdżonymi stackami (tab bar widoczny wszędzie
	// poza GameScoring na root stacku).
	if (auth?.accessToken && !auth?.tournamentId) {
		return (
			<RootStack.Navigator key="user" initialRouteName="MainTabs">
				<RootStack.Screen
					name="MainTabs"
					component={UserMainTabs}
					options={{ headerShown: false }}
				/>
				<RootStack.Screen
					name="GameScoring"
					component={GameScoringScreen}
					options={{
						...headerOptions,
						headerTitle: (props) => <HeaderTitle {...props} />,
						headerRight: () => <AccountMenuButton />,
						contentStyle: { backgroundColor: colors.bg },
					}}
				/>
			</RootStack.Navigator>
		);
	}

	// Zalogowany kodem turnieju: tylko lista meczów i rozgrywka (widok turniejowy)
	return (
		<RootStack.Navigator
			key="tournament"
			initialRouteName="GameList"
			screenOptions={{ contentStyle: paddedContent }}
		>
			<RootStack.Screen
				name="GameList"
				component={GameList}
				options={{
					...headerOptions,
					headerBackVisible: false,
					headerTitle: (props) => <HeaderTitle {...props} />,
					headerLeft: () => <TournamentRefereeExitButton />,
					headerRight: () => <LogoutButton />,
				}}
			/>
			<RootStack.Screen
				name="GameScoring"
				component={GameScoringScreen}
				options={{
					...headerOptions,
					headerBackVisible: false,
					headerTitle: (props) => <HeaderTitle {...props} />,
					headerLeft: () => <TournamentScoringLeaveButton />,
					contentStyle: { backgroundColor: colors.bg },
				}}
			/>
		</RootStack.Navigator>
	);
};

export default Screens;
