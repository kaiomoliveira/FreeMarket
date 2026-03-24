import React, { useEffect, useState } from "react";
import {
  Alert,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";

import { useRouter } from "expo-router";
import { signOut, updateProfile } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { ref, get, child } from "firebase/database";
import {
  ClipboardList, // Adicionado
  LogOut, // Adicionado
  MapPin,
  Package,
  Settings,
  ShoppingCart,
  User, // Adicionado
  UserCircle
} from "lucide-react-native";
import { auth, db, rtdb } from "../../config/firebaseConfig";

export default function UserScreen() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [menuVisible, setMenuVisible] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  const toggleMenu = () => setMenuVisible(!menuVisible);

  const handleMenuOption = (option: string) => {
    setMenuVisible(false);
    switch (option) {
      case "profile":
        router.push("/userPage"); // Ajuste para sua rota real
        break;
      case "settings":
        router.push("/userPage"); // Ajuste para sua rota real
        break;
      case "logout":
        handleLogout();
        break;
    }
  };

  const handleLogout = async () => {
    setMenuVisible(false); // Fecha o menu na hora

    // Se estiver rodando no navegador (Web)
    if (Platform.OS === "web") {
      const confirmacao = window.confirm("Deseja realmente sair da sua conta?");
      if (confirmacao) {
        try {
          await signOut(auth);
        } catch (error) {
          window.alert("Erro: Não foi possível encerrar a sessão.");
        }
      }
    } 
    // Se estiver rodando no Celular (Android/iOS)
    else {
      Alert.alert(
        "Sair", 
        "Deseja realmente sair da sua conta?", 
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Sair",
            style: "destructive",
            onPress: async () => {
              try {
                await signOut(auth);
              } catch (error) {
                Alert.alert("Erro", "Não foi possível encerrar a sessão.");
              }
            },
          },
        ]
      );
    }
  };


  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setIsLoggedIn(true);

        let fullName = "";
        let email = "";
        let phone = "";

        // Tenta buscar o nome do usuário do Firestore primeiro
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            const nome = (data.nome || "").toString().trim();
            if (nome) fullName = nome;
            if (data.email) email = data.email.toString().trim();
            
            const rawPhone = data.celular || data.telefone || data.phone;
            if (rawPhone) phone = rawPhone.toString().trim();
          }
        } catch (err) {
          console.error("Erro ao buscar dados do usuário no Firestore:", err);
        }

        // Se o telefone ainda estiver vazio, tenta resgatar do Realtime Database (Legado)
        if (!phone) {
          try {
            const dbRef = ref(rtdb);
            const snapshot = await get(child(dbRef, `User/${user.uid}`));
            if (snapshot.exists()) {
              const data = snapshot.val();
              const nome = (data.nome || "").toString().trim();
              if (nome && !fullName) fullName = nome;
              if (data.email && !email) email = data.email.toString().trim();
              
              const rawPhone = data.celular || data.telefone || data.phone;
              if (rawPhone) phone = rawPhone.toString().trim();
            }
          } catch (err) {
            console.error("Erro ao buscar dados do usuário no Realtime Database:", err);
          }
        }

        // Se não encontrou no Firestore, tenta pelo Auth user
        if (!email) email = user.email || "";
        if (!phone) phone = user.phoneNumber || "Telefone não cadastrado";
        if (!fullName) {
          fullName = (user.displayName || auth.currentUser?.displayName || "").toString().trim();
        }

        // Se achou um nome, atualiza displayName no Auth se necessário
        if (fullName && user.displayName !== fullName) {
          try {
            await updateProfile(user, { displayName: fullName });
            await auth.currentUser?.reload();
          } catch (err) {
            console.error("Erro ao atualizar displayName:", err);
          }
        }

        // Se ainda não tem nome, tentar pegar após recarregar (pode vir do Auth)
        if (!fullName) {
          try {
            await auth.currentUser?.reload();
            fullName = auth.currentUser?.displayName?.trim() || "";
          } catch (err) {
            console.error("Erro ao recarregar usuário:", err);
          }
        }

        if (!fullName) {
          fullName = "Usuário";
        }

        console.log("UserPage fullName resolved:", fullName, "auth.displayName:", user.displayName);
        setUserName(fullName);
        setUserEmail(email);
        setUserPhone(phone);
        setLoading(false);
      } else {
        setIsLoggedIn(false);
        setLoading(false);
        router.replace("/login");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const menuItems = [
    { id: 1, title: "Meus Pedidos", icon: <ShoppingCart color="#007BFF" size={30} />, route: "" },
    { id: 2, title: "Endereços de Entrega", icon: <MapPin color="#007BFF" size={30} />, route: "/Address" },
    { id: 3, title: "Produtos Comprados", icon: <Package color="#007BFF" size={30} />, route: "" },
    { id: 4, title: "Formas de Pagamento", icon: <ClipboardList color="#007BFF" size={30} />, route: "" },
  ];

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ fontSize: 16, color: "#666" }}>Carregando perfil...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {isLoggedIn ? (
        <>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.welcomeText}>Olá, </Text>
              <Text style={styles.nameText}>{userName || "Usuário"}</Text>
              {userEmail ? <Text style={styles.infoText}>{userEmail}</Text> : null}
              {userPhone ? <Text style={styles.infoText}>{userPhone}</Text> : null}
            </View>

            <TouchableOpacity
              style={styles.profileBtn}
              onPress={toggleMenu} // Agora abre o menu em vez de deslogar direto
              activeOpacity={0.7}
            >
              <User color="#007BFF" size={24} />
            </TouchableOpacity>

            {/* Modal do Menu (BAR) */}
            <Modal
              visible={menuVisible}
              transparent={true}
              animationType="fade"
              onRequestClose={toggleMenu}
            >
              <Pressable style={styles.modalOverlay} onPress={toggleMenu}>
                <View style={styles.menuBar}>
                  <TouchableOpacity
                    style={styles.menuBarItem}
                    onPress={() => handleMenuOption("profile")}
                  >
                    <UserCircle color="#007BFF" size={20} />
                    <Text style={styles.menuBarText}>Mostrar Perfil</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuBarItem}
                    onPress={() => handleMenuOption("settings")}
                  >
                    <Settings color="#007BFF" size={20} />
                    <Text style={styles.menuBarText}>Configurações</Text>
                  </TouchableOpacity>

                  <View style={styles.menuDivider} />

                  <TouchableOpacity
                    style={styles.menuBarItem}
                    onPress={() => handleMenuOption("logout")}
                  >
                    <LogOut color="#C62828" size={20} />
                    <Text style={[styles.menuBarText, { color: "#C62828" }]}>Sair</Text>
                  </TouchableOpacity>
                </View>
              </Pressable>
            </Modal>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Banner */}
            <View style={styles.bannerCard}>
              <Text style={styles.bannerTitle}>Recomendações da Semana</Text>
              <Text style={styles.bannerSubtitle}>Confira as ofertas da semana.</Text>
              <TouchableOpacity style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>Ver Ofertas</Text>
              </TouchableOpacity>
            </View>

            {/* Grid de Acesso Rápido */}
            <Text style={styles.sectionTitle}>Acesso Rápido</Text>
            <View style={styles.grid}>
              {menuItems.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={styles.gridItem}
                  onPress={() => item.route ? router.push(item.route as any) : null}
                >
                  <View style={styles.iconContainer}>{item.icon}</View>
                  <Text style={styles.gridText}>{item.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </>
      ) : (
        <ImageBackground
          source={require("../../assets/images/FreeMarketBackground.png")}
          style={styles.loginBackground}
          resizeMode="cover"
        >
          <View style={styles.loginPrompt}>
            <Text style={styles.loginMessage}>Você precisa estar logado para acessar esta página.</Text>
            <TouchableOpacity onPress={() => router.push("/login")}>
              <Text style={styles.loginLink}>Fazer Login</Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  scrollContent: { padding: 20 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    marginBottom: 10,
    zIndex: 10,
  },
  welcomeText: { fontSize: 16, color: "#666" },
  nameText: { fontSize: 22, fontWeight: "bold", color: "#007BFF", marginBottom: 2 },
  infoText: { fontSize: 14, color: "#555", marginTop: 2 },
  profileBtn: {
    backgroundColor: "#E8F2FF",
    padding: 12,
    borderRadius: 50,
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  // --- ESTILOS DO MENU BAR ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.1)", // Sombra leve no fundo
    justifyContent: "flex-start",
    alignItems: "flex-end",
  },
  menuBar: {
    backgroundColor: "#FFF",
    marginTop: 80, // Distância do topo para alinhar com o botão
    marginRight: 20,
    borderRadius: 15,
    width: 200,
    paddingVertical: 10,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  menuBarItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
  },
  menuBarText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#333",
    marginLeft: 12,
  },
  menuDivider: {
    height: 1,
    backgroundColor: "#EEE",
    marginVertical: 5,
    marginHorizontal: 15,
  },
  // --- FIM DOS ESTILOS MENU ---
  bannerCard: { backgroundColor: "#007BFF", borderRadius: 20, padding: 20, marginTop: 10 },
  bannerTitle: { color: "#FFF", fontSize: 18, fontWeight: "bold" },
  bannerSubtitle: { color: "#E8F5E9", fontSize: 14, marginTop: 5, marginBottom: 15 },
  bannerBtn: { backgroundColor: "#FFF", paddingVertical: 8, paddingHorizontal: 15, borderRadius: 8, alignSelf: "flex-start" },
  bannerBtnText: { color: "#007BFF", fontWeight: "bold", fontSize: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", color: "#333", marginTop: 30, marginBottom: 15 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  gridItem: { backgroundColor: "#FFF", width: "47%", height: 120, borderRadius: 15, padding: 15, justifyContent: "center", alignItems: "center", marginBottom: 20, elevation: 2 },
  iconContainer: { backgroundColor: "#E8F2FF", padding: 12, borderRadius: 12, marginBottom: 10 },
  gridText: { fontSize: 14, fontWeight: "600", color: "#333" },
  alertSection: { backgroundColor: "#FFF", borderRadius: 15, padding: 15, borderLeftWidth: 5, borderLeftColor: "#007BFF", marginTop: 10 },
  alertHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  alertTitle: { fontSize: 15, fontWeight: "bold", color: "#007BFF", marginLeft: 8 },
  alertText: { color: "#555", fontSize: 13, marginBottom: 3 },
  loginBackground: { flex: 1 },
  loginPrompt: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: "rgba(0,0,0,0.6)" },
  loginMessage: { fontSize: 18, color: "#FFF", textAlign: "center", marginBottom: 20 },
  loginLink: { fontSize: 16, color: "#007BFF", fontWeight: "bold", textDecorationLine: "underline" },
});