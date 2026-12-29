
import {
  View,
  Text,
  Button,
  StyleSheet
} from 'react-native';

export default function Profil({ route, navigation }) {

  // Récupération des données
  const { nom, prenom, filiere } = route.params;

  return (
    <View style={styles.container}>

      <Text style={styles.titre}>
        Profil étudiant
      </Text>

      <View style={styles.card}>

        <Text style={styles.label}>Nom :</Text>
        <Text style={styles.info}>{nom}</Text>

        <Text style={styles.label}>Prénom :</Text>
        <Text style={styles.info}>{prenom}</Text>

        <Text style={styles.label}>Filière :</Text>
        <Text style={styles.info}>{filiere}</Text>

      </View>

      <Button
        title="Retour au formulaire"
        onPress={() => navigation.goBack()}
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

  card: {
    backgroundColor: 'white',
    padding: 25,
    borderRadius: 12,
    marginBottom: 25,
    elevation: 3
  },

  label: {
    fontSize: 15,
    color: '#64748B',
    marginBottom: 5
  },

  info: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2563EB',
    marginBottom: 20
  }

});
