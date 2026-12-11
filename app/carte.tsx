import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CarteScreenPlaceholder() {
  return (
    <SafeAreaView style={styles.container}>
      <View>
        <Text style={styles.title}>La carte arrive à l’étape suivante.</Text>
        <Text style={styles.subtitle}>Après validation de l’accueil.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F3E9", alignItems: "center", justifyContent: "center", padding: 28 },
  title: { color: "#183A31", fontSize: 22, fontWeight: "800", textAlign: "center" },
  subtitle: { color: "#77877F", fontSize: 14, marginTop: 10, textAlign: "center" },
});
