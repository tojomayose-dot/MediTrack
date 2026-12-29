
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import Formulaire from './screens/Formulaire';
import Profil from './screens/Profil';

const Stack = createNativeStackNavigator();

export default function App() {

  return (
    <NavigationContainer>

      <Stack.Navigator>

        <Stack.Screen
          name="Formulaire"
          component={Formulaire}
          options={{ title: 'Inscription étudiant' }}
        />

        <Stack.Screen
          name="Profil"
          component={Profil}
          options={{ title: 'Profil étudiant' }}
        />

      </Stack.Navigator>

    </NavigationContainer>
  );
}
