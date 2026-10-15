
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { requireSupabase } from '../lib/supabase';

// Represents one ingredient stored in the Virtual Fridge
type FridgeItem = {
  id: string;
  name: string;
  quantity: number;
  preparationState: 'whole' | 'pre-cut' | 'cooked' | 'frozen';
};

export default function VirtualFridge() {
  const router = useRouter();

  // Stores what the user is currently typing
  const [ingredient, setIngredient] = useState('');

  // Stores the quantity the user is currently typing
  const [quantity, setQuantity] = useState('1');

  // Stores the selected preparation state
  const [preparationState, setPreparationState] =
    useState<FridgeItem['preparationState']>('whole');

  // Stores all ingredients added to the fridge
  const [ingredients, setIngredients] = useState<FridgeItem[]>([]);

  // Stores the current user's ID
  const [userId, setUserId] = useState<string | null>(null);

  // Tracks whether the database is loading or saving
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Stores any database connection errors
  const [connectionError, setConnectionError] =
    useState<string | null>(null);

  // Preparation states that the user can choose from
  const preparationOptions: FridgeItem['preparationState'][] = [
    'whole',
    'pre-cut',
    'cooked',
    'frozen',
  ];

  // Returns to the previous screen
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  // Loads saved ingredients when the Virtual Fridge opens
  useEffect(() => {
    let active = true;

    const initializeFridge = async () => {
      try {
        const supabase = requireSupabase();

        console.log('Connecting Virtual Fridge to Supabase...');

        // Check if a user is already signed in
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        let currentUser = sessionData.session?.user ?? null;

        // Automatically create an anonymous user if needed
        if (!currentUser) {
          console.log('Creating anonymous user...');

          const { data, error } =
            await supabase.auth.signInAnonymously();

          if (error) {
            throw error;
          }

          currentUser = data.user;
        }

        if (!currentUser) {
          throw new Error('Unable to create a user session.');
        }

        const currentUserId = currentUser.id;

        console.log('Authentication successful:', currentUserId);

        // Store the authenticated user before loading ingredients
        if (active) {
          setUserId(currentUserId);
        }

        // Retrieve ingredients belonging to this user
        const { data: fridgeData, error: fridgeError } =
          await supabase
            .from('fridge_items')
            .select('id, name, quantity, preparation_state')
            .eq('user_id', currentUserId)
            .order('created_at', { ascending: true });

        if (fridgeError) {
          throw fridgeError;
        }

        // Convert database rows into Fridge Item objects
        const savedIngredients: FridgeItem[] = (fridgeData ?? []).map(
          item => ({
            id: item.id,
            name: item.name,
            quantity: Number(item.quantity),
            preparationState:
              item.preparation_state as FridgeItem['preparationState'],
          })
        );

        if (active) {
          setIngredients(savedIngredients);
          setConnectionError(null);
        }

        console.log('Fridge loaded successfully.');
        console.log('Ingredients loaded:', savedIngredients.length);

      } catch (error) {
        console.error('Virtual Fridge Error:', error);

        if (active) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);

          setConnectionError(errorMessage);

          Alert.alert(
            'Error Loading Fridge',
            errorMessage
          );
        }

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initializeFridge();

    return () => {
      active = false;
    };
  }, []);

  // Checks that the same user is still signed in
  const getCurrentClient = async () => {
    const supabase = requireSupabase();

    const { data, error } = await supabase.auth.getUser();

    if (error) {
      throw error;
    }

    if (!data.user || data.user.id !== userId) {
      throw new Error(
        'Your session has changed. Reopen the Virtual Fridge.'
      );
    }

    return supabase;
  };

  // Adds a new ingredient to the fridge
  const addIngredient = async () => {
    const trimmedIngredient = ingredient.trim();

    // Do not add an empty ingredient
    if (trimmedIngredient === '') {
      return;
    }

    // Convert quantity input into a number
    const ingredientQuantity = Number(quantity);

    // Do not add an invalid quantity
    if (
      !Number.isFinite(ingredientQuantity) ||
      ingredientQuantity <= 0
    ) {
      Alert.alert(
        'Invalid Quantity',
        'Enter a quantity greater than zero.'
      );
      return;
    }

    // Do not add ingredients if the database is unavailable
    if (!userId || loading || saving || connectionError) {
      return;
    }

    // Prevent duplicate ingredients
    const ingredientAlreadyExists = ingredients.some(
      item =>
        item.name.toLowerCase() === trimmedIngredient.toLowerCase()
    );

    if (ingredientAlreadyExists) {
      setIngredient('');
      return;
    }

    setSaving(true);

    try {
      const supabase = await getCurrentClient();

      console.log('Adding ingredient:', trimmedIngredient);

      // Save the new ingredient to Supabase
      const { data, error } = await supabase
        .from('fridge_items')
        .insert({
          user_id: userId,
          name: trimmedIngredient,
          quantity: ingredientQuantity,
          preparation_state: preparationState,
        })
        .select('id, name, quantity, preparation_state')
        .single();

      if (error) {
        throw error;
      }

      // Creates the Fridge Item object that can later be used by Recipe Browser
      const newIngredient: FridgeItem = {
        id: data.id,
        name: data.name,
        quantity: Number(data.quantity),
        preparationState:
          data.preparation_state as FridgeItem['preparationState'],
      };

      setIngredients(current => [...current, newIngredient]);

      console.log('Ingredient saved successfully:', newIngredient.name);

      // Clear the input after adding
      setIngredient('');

      // Reset quantity after adding
      setQuantity('1');

      // Reset preparation state after adding
      setPreparationState('whole');

    } catch (error) {
      console.error('Error Adding Ingredient:', error);

      Alert.alert(
        'Error Adding Ingredient',
        error instanceof Error ? error.message : String(error)
      );

    } finally {
      setSaving(false);
    }
  };

  // Removes one ingredient from the fridge
  const removeIngredient = async (idToRemove: string) => {
    if (!userId || loading || saving || connectionError) {
      return;
    }

    setSaving(true);

    try {
      const supabase = await getCurrentClient();

      // Remove the ingredient from Supabase
      const { data, error } = await supabase
        .from('fridge_items')
        .delete()
        .eq('id', idToRemove)
        .eq('user_id', userId)
        .select('id');

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error('Ingredient was not deleted.');
      }

      // Update the ingredient list
      setIngredients(current =>
        current.filter(item => item.id !== idToRemove)
      );

      console.log('Ingredient removed successfully.');

    } catch (error) {
      console.error('Error Removing Ingredient:', error);

      Alert.alert(
        'Error Removing Ingredient',
        error instanceof Error ? error.message : String(error)
      );

    } finally {
      setSaving(false);
    }
  };

  // Removes all ingredients from the fridge
  const clearAllIngredients = async () => {
    if (!userId || loading || saving || connectionError) {
      return;
    }

    setSaving(true);

    try {
      const supabase = await getCurrentClient();

      // Delete all ingredients belonging to this user
      const { data, error } = await supabase
        .from('fridge_items')
        .delete()
        .eq('user_id', userId)
        .select('id');

      if (error) {
        throw error;
      }

      // Confirm all displayed ingredients were deleted
      if ((data?.length ?? 0) !== ingredients.length) {
        throw new Error(
          'Not all ingredients were deleted. Reopen the fridge to refresh.'
        );
      }

      setIngredients([]);

      console.log('All ingredients cleared successfully.');

    } catch (error) {
      console.error('Error Clearing Fridge:', error);

      Alert.alert(
        'Error Clearing Fridge',
        error instanceof Error ? error.message : String(error)
      );

    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>

      {/* Back button returns to the previous screen */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={goBack}
      >
        <Text style={styles.backButtonText}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Virtual Fridge</Text>

      <Text style={styles.subtitle}>
        {ingredients.length}{' '}
        {ingredients.length === 1 ? 'ingredient' : 'ingredients'}
      </Text>

      {/* Ingredient Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Enter an ingredient"
          placeholderTextColor="#7f8ea3"
          value={ingredient}
          onChangeText={setIngredient}
          onSubmitEditing={addIngredient}
        />

        <TouchableOpacity
          style={styles.addButton}
          onPress={addIngredient}
          disabled={loading || saving || !userId || !!connectionError}
        >
          <Text style={styles.addButtonText}>
            {saving ? 'Saving...' : 'Add'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quantity Input */}
      <Text style={styles.inputLabel}>Quantity</Text>

      <TextInput
        style={styles.quantityInput}
        placeholder="1"
        placeholderTextColor="#7f8ea3"
        value={quantity}
        onChangeText={setQuantity}
        keyboardType="numeric"
      />

      {/* Preparation State */}
      <Text style={styles.inputLabel}>Preparation</Text>

      <View style={styles.preparationContainer}>
        {preparationOptions.map(option => (
          <TouchableOpacity
            key={option}
            style={[
              styles.preparationButton,
              preparationState === option &&
                styles.selectedPreparationButton,
            ]}
            onPress={() => setPreparationState(option)}
          >
            <Text
              style={[
                styles.preparationButtonText,
                preparationState === option &&
                  styles.selectedPreparationButtonText,
              ]}
            >
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Connection error message */}
      {connectionError && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>
            Supabase Connection Error
          </Text>

          <Text style={styles.errorText}>
            {connectionError}
          </Text>
        </View>
      )}

      {/* Clear All button only appears when there are ingredients */}
      {ingredients.length > 0 && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={clearAllIngredients}
          disabled={loading || saving || !!connectionError}
        >
          <Text style={styles.clearButtonText}>Clear All</Text>
        </TouchableOpacity>
      )}

      {/* Ingredient list */}
      <FlatList
        data={ingredients}
        keyExtractor={item => item.id}
        contentContainerStyle={
          ingredients.length === 0
            ? styles.emptyListContainer
            : undefined
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {loading
              ? 'Loading your fridge...'
              : connectionError
                ? 'Unable to load ingredients. See the connection error above.'
                : !userId
                  ? 'Unable to authenticate with Supabase.'
                  : 'Your fridge is empty. Add an ingredient above.'}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.ingredientCard}>
            <View style={styles.ingredientInfo}>
              <Text style={styles.ingredientText}>
                {item.name}
              </Text>

              <Text style={styles.ingredientDetails}>
                Quantity: {item.quantity}
              </Text>

              <Text style={styles.ingredientDetails}>
                Preparation: {item.preparationState}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => removeIngredient(item.id)}
              disabled={loading || saving || !!connectionError}
            >
              <Text style={styles.removeButtonText}>Remove</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070a',
    paddingHorizontal: 24,
    paddingTop: 50,
  },

  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#132b4f',
    borderWidth: 1,
    borderColor: '#1877f2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 20,
  },

  backButtonText: {
    color: '#68adff',
    fontWeight: '600',
    fontSize: 16,
  },

  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 15,
    color: '#8d9bb0',
    marginBottom: 24,
  },

  inputRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },

  input: {
    flex: 1,
    backgroundColor: '#11161d',
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#202a36',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginRight: 10,
  },

  addButton: {
    backgroundColor: '#1877f2',
    paddingHorizontal: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },

  addButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 16,
  },

  inputLabel: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },

  quantityInput: {
    backgroundColor: '#11161d',
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#202a36',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 18,
  },

  preparationContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },

  preparationButton: {
    backgroundColor: '#11161d',
    borderWidth: 1,
    borderColor: '#202a36',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
    marginBottom: 8,
  },

  selectedPreparationButton: {
    backgroundColor: '#132b4f',
    borderColor: '#1877f2',
  },

  preparationButtonText: {
    color: '#8d9bb0',
    fontWeight: '600',
  },

  selectedPreparationButtonText: {
    color: '#68adff',
  },

  clearButton: {
    alignSelf: 'flex-end',
    backgroundColor: '#0d223d',
    borderWidth: 1,
    borderColor: '#1877f2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 16,
  },

  clearButtonText: {
    color: '#4da3ff',
    fontWeight: '600',
  },

  ingredientCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f141b',
    borderWidth: 1,
    borderColor: '#1d2733',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
  },

  ingredientInfo: {
    flex: 1,
    marginRight: 12,
  },

  ingredientText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '500',
    marginBottom: 4,
  },

  ingredientDetails: {
    color: '#8d9bb0',
    fontSize: 14,
    marginTop: 2,
  },

  removeButton: {
    backgroundColor: '#132b4f',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },

  removeButtonText: {
    color: '#68adff',
    fontWeight: '600',
    fontSize: 14,
  },

  emptyListContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  emptyText: {
    color: '#6f7d90',
    textAlign: 'center',
    fontSize: 16,
  },

  // Displays database connection errors
  errorContainer: {
    backgroundColor: '#2b1519',
    borderWidth: 1,
    borderColor: '#ff5555',
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
  },

  errorTitle: {
    color: '#ff7777',
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 6,
  },

  errorText: {
    color: '#ffb0b0',
    fontSize: 14,
  },
});
