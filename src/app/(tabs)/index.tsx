import { Button, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

export default function HomeScreen() {
  const router = useRouter();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <Text>Home Screen</Text>
      <Button
        title="Go to Profile"
        onPress={() => router.push('/ProfileScreen')}
      />
      <Button
        title="Go to Preferences"
        onPress={() => router.push('/PreferencesScreen')}
      />
      <Button
        title="Go to Virtual Fridge"
        onPress={() => router.push('/VirtualFridge')}
      />
      <Button
        title="Go to Recipe Generator"
        onPress={() => router.push('/RecipeGenerator')}
      />
    </View>
  );
}
