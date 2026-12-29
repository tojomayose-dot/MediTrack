import React from 'react';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '../constants/theme';
import { TodayScreen } from '../screens/EcranAujourdhui';
import { TreatmentsScreen } from '../screens/EcranTraitements';
import { TreatmentFormScreen } from '../screens/EcranFormulaireTraitement';
import { HistoryScreen } from '../screens/EcranHistorique';
import { AppointmentsScreen } from '../screens/EcranRendezVous';
import { PrescriptionsScreen } from '../screens/EcranOrdonnances';

export type MainTabParamList = {
  Today: undefined;
  Treatments: undefined;
  Appointments: undefined;
  Prescriptions: undefined;
  History: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  TreatmentForm: { treatmentId?: number } | undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<keyof MainTabParamList, { focused: IoniconName; idle: IoniconName }> = {
  Today: { focused: 'today', idle: 'today-outline' },
  Treatments: { focused: 'medkit', idle: 'medkit-outline' },
  Appointments: { focused: 'calendar', idle: 'calendar-outline' },
  Prescriptions: { focused: 'document-text', idle: 'document-text-outline' },
  History: { focused: 'time', idle: 'time-outline' },
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: {
          fontSize: typography.size.xl,
          fontWeight: typography.weight.bold,
          color: colors.text,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: typography.weight.semibold,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = TAB_ICONS[route.name];
          return <Ionicons name={focused ? icons.focused : icons.idle} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Today"
        component={TodayScreen}
        options={{
          title: "Aujourd'hui",
          tabBarLabel: "Aujourd'hui",
          headerTitle: 'MediTrack',
          headerTitleStyle: {
            fontSize: typography.size.xl,
            fontWeight: typography.weight.bold,
            color: colors.primaryDark,
          },
        }}
      />
      <Tab.Screen
        name="Treatments"
        component={TreatmentsScreen}
        options={{ title: 'Traitements', tabBarLabel: 'Traitements' }}
      />
      <Tab.Screen
        name="Appointments"
        component={AppointmentsScreen}
        options={{ title: 'Rendez-vous', tabBarLabel: 'RDV' }}
      />
      <Tab.Screen
        name="Prescriptions"
        component={PrescriptionsScreen}
        options={{ title: 'Ordonnances', tabBarLabel: 'Ordonnances' }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ title: 'Historique', tabBarLabel: 'Historique' }}
      />
    </Tab.Navigator>
  );
}

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

export default function AppNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: {
            fontSize: typography.size.lg,
            fontWeight: typography.weight.bold,
            color: colors.text,
          },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="TreatmentForm"
          component={TreatmentFormScreen}
          options={({ route }) => ({
            presentation: 'modal',
            title: route.params?.treatmentId
              ? 'Modifier le traitement'
              : 'Nouveau traitement',
          })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
