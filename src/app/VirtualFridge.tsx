import { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function VirtualFridge() {
  // Stores what the user is currently typing
  const [ingredient, setIngredient] = useState('');

  // Stores all ingredients added to the fridge
  const [ingredients, setIngredients] = useState<string[]>([]);

  // Adds a new ingredient to the fridge
  const addIngredient = () => {
    const trimmedIngredient = ingredient.trim();

    // Do not add an empty ingredient
    if (trimmedIngredient === '') {
      return;
    }

    // Prevent duplicate ingredients
    const ingredientAlreadyExists = ingredients.some(
      item => item.toLowerCase() === trimmedIngredient.toLowerCase()
    );

    if (ingredientAlreadyExists) {
      setIngredient('');
      return;
    }

    setIngredients([...ingredients, trimmedIngredient]);

    // Clear the input after adding
    setIngredient('');
  };

  // Removes one ingredient from the fridge
  const removeIngredient = (indexToRemove: number) => {
    setIngredients(
      ingredients.filter((_, index) => index !== indexToRemove)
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
        {ingredients.length} {ingredients.length === 1 ? 'ingredient' : 'ingredients'}
      </Text>

      {/* Input and Add button */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Enter an ingredient"
          placeholderTextColor="#7f8ea3"
          value={ingredient}
          onChangeText={setIngredient}
          onSubmitEditing={addIngredient}
        />

        <TouchableOpacity style={styles.addButton} onPress={addIngredient}>
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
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
        keyExtractor={(item, index) => `${item}-${index}`}
        contentContainerStyle={
          ingredients.length === 0 ? styles.emptyListContainer : undefined
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Your fridge is empty. Add an ingredient above.
          </Text>
        }
        renderItem={({ item, index }) => (
          <View style={styles.ingredientCard}>
            <Text style={styles.ingredientText}>{item}</Text>

            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => removeIngredient(index)}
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

  ingredientText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '500',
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