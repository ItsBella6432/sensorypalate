import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import VirtualFridge from '@/screens/VirtualFridge';
import RecipeGenerator from '@/screens/RecipeGenerator';

export type RootStackParamList = {
  Home: undefined;
  Profile: undefined;
  Settings: undefined;
  VirtualFridge: undefined;
  RecipeGenerator: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="VirtualFridge" component={VirtualFridge} />
        <Stack.Screen name="RecipeGenerator" component={RecipeGenerator} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
