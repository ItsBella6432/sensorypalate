import { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

// Represents one ingredient stored in the Virtual Fridge
type FridgeItem = {
  id: string;
  name: string;
  quantity: number;
  preparationState: 'whole' | 'pre-cut' | 'cooked' | 'frozen';
};

export default function VirtualFridge() {
  // Stores what the user is currently typing
  const [ingredient, setIngredient] = useState('');

  // Stores the quantity the user is currently typing
  const [quantity, setQuantity] = useState('1');

  // Stores the selected preparation state
  const [preparationState, setPreparationState] =
    useState<FridgeItem['preparationState']>('whole');

  // Stores all ingredients added to the fridge
  const [ingredients, setIngredients] = useState<FridgeItem[]>([]);

  // Preparation states that the user can choose from
  const preparationOptions: FridgeItem['preparationState'][] = [
    'whole',
    'pre-cut',
    'cooked',
    'frozen',
  ];

  // Adds a new ingredient to the fridge
  const addIngredient = () => {
    const trimmedIngredient = ingredient.trim();

    // Do not add an empty ingredient
    if (trimmedIngredient === '') {
      return;
    }

    // Convert quantity input into a number
    const ingredientQuantity = Number(quantity);

    // Do not add an invalid quantity
    if (
      Number.isNaN(ingredientQuantity) ||
      ingredientQuantity <= 0
    ) {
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

    // Creates the Fridge Item object that can later be used by Recipe Browser
    const newIngredient: FridgeItem = {
      id: Date.now().toString(),
      name: trimmedIngredient,
      quantity: ingredientQuantity,
      preparationState: preparationState,
    };

    setIngredients([...ingredients, newIngredient]);

    // Clear the input after adding
    setIngredient('');

    // Reset quantity after adding
    setQuantity('1');

    // Reset preparation state after adding
    setPreparationState('whole');
  };

  // Removes one ingredient from the fridge
  const removeIngredient = (idToRemove: string) => {
    setIngredients(
      ingredients.filter(item => item.id !== idToRemove)
    );
  };

  // Removes all ingredients from the fridge
  const clearAllIngredients = () => {
    setIngredients([]);
  };

  return (
    <View style={styles.container}>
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
        >
          <Text style={styles.addButtonText}>Add</Text>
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

      {/* Clear All button only appears when there are ingredients */}
      {ingredients.length > 0 && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={clearAllIngredients}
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
            Your fridge is empty. Add an ingredient above.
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
});