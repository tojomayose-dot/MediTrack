
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Button,
  StyleSheet
} from 'react-native';

export default function Formulaire({ navigation }) {

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [filiere, setFiliere] = useState('');

  function envoyerDonnees() {

    if (
      nom.trim() === '' ||
      prenom.trim() === '' ||
      filiere.trim() === ''
    ) {
      alert('Veuillez remplir tous les champs');
      return;
    }

    navigation.navigate('Profil', {
      nom: nom,
      prenom: prenom,
      filiere: filiere
    });

  }

  return (
    <View style={styles.container}>

      <Text style={styles.titre}>
        Formulaire étudiant
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Nom"
        value={nom}
        onChangeText={setNom}
      />

      <TextInput
        style={styles.input}
        placeholder="Prénom"
        value={prenom}
        onChangeText={setPrenom}
      />

      <TextInput
        style={styles.input}
        placeholder="Filière"
        value={filiere}
        onChangeText={setFiliere}
      />

      <Button
        title="Envoyer"
        onPress={envoyerDonnees}
      />

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    padding: 25,
    justifyContent: 'center',
    backgroundColor: '#F1F5F9'
  },

  titre: {
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30
  },

  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 14,
    borderRadius: 8,
    marginBottom: 15
  }

});
