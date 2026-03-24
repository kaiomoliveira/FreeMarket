import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
  ScrollView
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, MapPin, Plus, Trash2, Star } from "lucide-react-native";
import { auth, db } from "../../config/firebaseConfig";
import {
  collection,
  query,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  writeBatch
} from "firebase/firestore";

interface Address {
  id: string;
  cep: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  complemento: string;
  isDefault: boolean;
}

export default function AddressScreen() {
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);

  // Form State
  const [form, setForm] = useState({
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "",
    estado: "",
    complemento: "",
    isDefault: false
  });

  const loadAddresses = async (userId: string) => {
    try {
      setLoading(true);
      const q = query(collection(db, "users", userId, "addresses"));
      const snapshot = await getDocs(q);
      const fetched: Address[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Address);
      });
      
      fetched.sort((a, b) => (b.isDefault === a.isDefault ? 0 : b.isDefault ? 1 : -1));
      setAddresses(fetched);
    } catch (error: any) {
      console.error("Erro ao buscar endereços:", error);
      Alert.alert("Erro", "Falha ao carregar endereços: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        loadAddresses(user.uid);
      } else {
        setLoading(false);
        setAddresses([]);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleFetchCep = async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, "");
    setForm((prev) => ({ ...prev, cep: cleanCep }));

    if (cleanCep.length === 8) {
      setCepLoading(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await response.json();
        
        if (!data.erro) {
          setForm((prev) => ({
            ...prev,
            rua: data.logradouro || "",
            bairro: data.bairro || "",
            cidade: data.localidade || "",
            estado: data.uf || ""
          }));
        } else {
          Alert.alert("Erro", "CEP não encontrado.");
        }
      } catch (error) {
        Alert.alert("Erro", "Falha ao buscar CEP.");
      } finally {
        setCepLoading(false);
      }
    }
  };

  const handleSaveAddress = async () => {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert("Erro", "Sessão não identificada. Saia e entre novamente na conta.");
      return;
    }
    if (!form.cep || !form.rua || !form.numero || !form.bairro || !form.cidade || !form.estado) {
      Alert.alert("Aviso", "Preencha todos os campos obrigatórios.");
      return;
    }

    try {
      setLoading(true);
      
      const isFirst = addresses.length === 0;
      const shouldBeDefault = form.isDefault || isFirst;
      
      if (shouldBeDefault && !isFirst) {
        // Remove 'default' dos outros
        const batch = writeBatch(db);
        const q = query(collection(db, "users", user.uid, "addresses"));
        const snapshot = await getDocs(q);
        snapshot.forEach((docSnap) => {
          if (docSnap.data().isDefault) {
            batch.update(docSnap.ref, { isDefault: false });
          }
        });
        await batch.commit();
      }

      await addDoc(collection(db, "users", user.uid, "addresses"), {
        ...form,
        isDefault: shouldBeDefault
      });
      
      setModalVisible(false);
      setForm({ cep: "", rua: "", numero: "", bairro: "", cidade: "", estado: "", complemento: "", isDefault: false });
      await loadAddresses(user.uid);
      Alert.alert("Sucesso", "Endereço cadastrado com sucesso!");
    } catch (error: any) {
      console.error(error);
      Alert.alert("Erro Firebase", "Não foi possível salvar o endereço. Detalhe: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    
    Alert.alert("Excluir", "Deseja remover este endereço?", [
      { text: "Cancelar", style: "cancel" },
      { 
        text: "Excluir", 
        style: "destructive", 
        onPress: async () => {
          try {
            await deleteDoc(doc(db, "users", user.uid, "addresses", id));
            await loadAddresses(user.uid);
          } catch (e) {
            Alert.alert("Erro", "Falha ao excluir.");
          }
        } 
      }
    ]);
  };

  const handleSetDefault = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    
    try {
      setLoading(true);
      const batch = writeBatch(db);
      
      const q = query(collection(db, "users", user.uid, "addresses"));
      const snapshot = await getDocs(q);
      
      snapshot.forEach((docSnap) => {
        if (docSnap.id === id) {
          batch.update(docSnap.ref, { isDefault: true });
        } else if (docSnap.data().isDefault) {
          batch.update(docSnap.ref, { isDefault: false });
        }
      });
      
      await batch.commit();
      await loadAddresses(user.uid);
    } catch (e) {
      Alert.alert("Erro", "Falha ao definir como padrão.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft color="#333" size={24} />
        </TouchableOpacity>
        <Text style={styles.title}>Endereços de Entrega</Text>
      </View>

      {loading && addresses.length === 0 ? (
        <ActivityIndicator size="large" color="#007BFF" style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Nenhum endereço cadastrado.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.addressCard}>
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <MapPin size={20} color="#007BFF" />
                  <Text style={styles.streetName}>{item.rua}, {item.numero}</Text>
                </View>
                {item.isDefault && (
                  <View style={styles.defaultBadge}>
                    <Star size={12} color="#FFF" fill="#FFF" />
                    <Text style={styles.defaultText}>Padrão</Text>
                  </View>
                )}
              </View>
              
              <Text style={styles.addressDetails}>
                {item.bairro} - {item.cidade}/{item.estado}
              </Text>
              <Text style={styles.addressCep}>CEP: {item.cep}</Text>
              {item.complemento ? <Text style={styles.addressDetails}>{item.complemento}</Text> : null}

              <View style={styles.cardActions}>
                {!item.isDefault && (
                  <TouchableOpacity onPress={() => handleSetDefault(item.id)} style={styles.setDefaultBtn}>
                    <Text style={styles.setDefaultText}>Tornar padrão</Text>
                  </TouchableOpacity>
                )}
                
                <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.deleteBtn}>
                  <Trash2 size={20} color="#C62828" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Plus size={24} color="#FFF" />
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo Endereço</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.closeModalText}>X</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>CEP *</Text>
              <View style={styles.cepContainer}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder="00000000"
                  keyboardType="numeric"
                  value={form.cep}
                  onChangeText={handleFetchCep}
                  maxLength={8}
                />
                {cepLoading && <ActivityIndicator style={{ marginLeft: 10 }} color="#007BFF" />}
              </View>

              <Text style={styles.label}>Logradouro (Rua, Av.) *</Text>
              <TextInput style={styles.input} value={form.rua} onChangeText={(t) => setForm({ ...form, rua: t })} />

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.label}>Número *</Text>
                  <TextInput style={styles.input} keyboardType="numeric" value={form.numero} onChangeText={(t) => setForm({ ...form, numero: t })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Complemento</Text>
                  <TextInput style={styles.input} value={form.complemento} onChangeText={(t) => setForm({ ...form, complemento: t })} />
                </View>
              </View>

              <Text style={styles.label}>Bairro *</Text>
              <TextInput style={styles.input} value={form.bairro} onChangeText={(t) => setForm({ ...form, bairro: t })} />

              <View style={styles.row}>
                <View style={{ flex: 2, marginRight: 10 }}>
                  <Text style={styles.label}>Cidade *</Text>
                  <TextInput style={styles.input} value={form.cidade} onChangeText={(t) => setForm({ ...form, cidade: t })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Estado *</Text>
                  <TextInput style={styles.input} value={form.estado} onChangeText={(t) => setForm({ ...form, estado: t })} maxLength={2} autoCapitalize="characters" />
                </View>
              </View>

              <View style={styles.switchContainer}>
                <Text style={styles.switchLabel}>Definir como endereço padrão</Text>
                <Switch 
                  value={form.isDefault} 
                  onValueChange={(val) => setForm({ ...form, isDefault: val })} 
                  thumbColor={form.isDefault ? "#007BFF" : "#ccc"}
                  trackColor={{ false: "#eee", true: "#cce5ff" }}
                />
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveAddress}>
                <Text style={styles.saveBtnText}>SALVAR ENDEREÇO</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE"
  },
  backButton: { padding: 5, marginRight: 15 },
  title: { fontSize: 20, fontWeight: "bold", color: "#333" },
  listContainer: { padding: 20, paddingBottom: 100 },
  emptyText: { textAlign: "center", marginTop: 50, color: "#666", fontSize: 16 },
  
  addressCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  streetName: { fontSize: 16, fontWeight: "bold", color: "#333", marginLeft: 8 },
  defaultBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#4CAF50",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  defaultText: { color: "#FFF", fontSize: 12, fontWeight: "bold", marginLeft: 4 },
  addressDetails: { fontSize: 14, color: "#666", marginTop: 2, marginLeft: 28 },
  addressCep: { fontSize: 14, color: "#666", marginTop: 2, marginLeft: 28, fontWeight: "500" },
  
  cardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 10
  },
  setDefaultBtn: { marginRight: "auto", paddingVertical: 5, paddingHorizontal: 10 },
  setDefaultText: { color: "#007BFF", fontWeight: "600" },
  deleteBtn: { padding: 5 },

  fab: {
    position: "absolute",
    bottom: 30,
    right: 30,
    backgroundColor: "#007BFF",
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end"
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "90%"
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20
  },
  modalTitle: { fontSize: 20, fontWeight: "bold" },
  closeModalText: { fontSize: 20, color: "#999", padding: 5, fontWeight: "bold" },
  label: { fontSize: 14, color: "#666", marginBottom: 5, fontWeight: "500" },
  input: {
    backgroundColor: "#F0F0F0",
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 15,
    fontSize: 16
  },
  cepContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  switchContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 15
  },
  switchLabel: { fontSize: 16, color: "#333", fontWeight: "500" },
  saveBtn: {
    backgroundColor: "#007BFF",
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
    marginBottom: 20
  },
  saveBtnText: { color: "#FFF", fontSize: 16, fontWeight: "bold" }
});
