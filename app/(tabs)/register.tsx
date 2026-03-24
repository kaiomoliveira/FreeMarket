import { AntDesign } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { GoogleAuthProvider, createUserWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { ref, set, update } from "firebase/database";
import React, { useState } from "react";
import {
  Alert,
  ImageBackground,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { auth, db, rtdb } from "../../config/firebaseConfig";

export default function RegisterScreen() {
  const router = useRouter();
  const [form, setForm] = useState({
    nome: "",
    celular: "",
    email: "",
    senha: "",
  });

  const handleSignUp = async () => {
    if (!form.email || !form.senha || !form.nome) {
      if (Platform.OS === "web") {
        window.alert("Erro: Preencha todos os campos obrigatórios.");
      } else {
        Alert.alert("Erro", "Preencha todos os campos obrigatórios.");
      }
      return;
    }

    try {
      // 1. Cria o usuário no Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        form.email,
        form.senha,
      );
      const user = userCredential.user;

      // 2. Salva dados adicionais no Firestore e Realtime Database (gravação dupla)
      await setDoc(doc(db, "users", user.uid), {
        nome: form.nome,
        celular: form.celular,
        email: form.email,
        createdAt: new Date(),
      });
      await set(ref(rtdb, "User/" + user.uid), {
        nome: form.nome,
        celular: form.celular,
        email: form.email,
        senha: form.senha
      });

      // 3. Atualiza o displayName do usuário no Auth com o nome completo
      await updateProfile(user, {
        displayName: form.nome,
      });

      console.log("Usuário cadastrado com sucesso:", user.uid);

      // 3. Alerta de sucesso e Redirecionamento
      if (Platform.OS === "web") {
        window.alert("Conta criada com sucesso!");
        router.replace("/login"); // Vai direto para o login na web
      } else {
        Alert.alert("Sucesso!", "Conta criada com sucesso.", [
          { text: "Ir para o Login", onPress: () => router.replace("/login") },
        ]);
      }

    } catch (error: any) {
      console.error("ERRO COMPLETO:", error);

      let mensagem = "Ocorreu um erro inesperado.";

      if (error.code === "auth/weak-password")
        mensagem = "A senha deve ter pelo menos 6 dígitos.";
      if (error.code === "auth/email-already-in-use")
        mensagem = "Este e-mail já está cadastrado.";
      if (error.code === "permission-denied")
        mensagem = "Erro de permissão no banco de dados.";

      if (Platform.OS === "web") {
        window.alert("Erro ao cadastrar: " + mensagem);
      } else {
        Alert.alert("Erro ao cadastrar", mensagem);
      }
    }
  };

  const handleGoogleRegister = async () => {
    if (Platform.OS === "web") {
      try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const user = result.user;

        // Salva ou atualiza no Firestore e Realtime Database
        await setDoc(
          doc(db, "users", user.uid),
          {
            nome: user.displayName || "Usuário",
            email: user.email,
            createdAt: new Date(),
          },
          { merge: true }
        );
        await update(ref(rtdb, "User/" + user.uid), {
          nome: user.displayName || "Usuário",
          email: user.email,
        });

        window.alert("Conta Google conectada com sucesso!");
        router.replace("/userPage");
      } catch (error: any) {
        console.error("Erro no login com Google:", error);
        window.alert("Erro ao registrar com a Google.");
      }
    } else {
      Alert.alert(
        "Aviso",
        "O login com Google nativo requer configuração de Client IDs e bibliotecas adicionais. Utilize a plataforma Web para essa funcionalidade no momento."
      );
    }
  };

  return (
    <ImageBackground
      source={require("../../assets/images/FreeMarketBackground.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.overlay}>
        <View style={styles.header}>
          <Text style={styles.title}>Nova conta</Text>
          <Text style={styles.subtitle}>
            Cadastre-se para ter acesso a todos os produtos
          </Text>
        </View>

        <View style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nome Completo</Text>

            <TextInput
              style={styles.input}
              placeholder="Seu nome completo"
              placeholderTextColor="#999"
              value={form.nome}
              onChangeText={(val) => setForm({ ...form, nome: val })}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Celular / WhatsApp</Text>
            <TextInput
              style={styles.input}
              placeholder="(00) 00000-0000"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
              maxLength={15}
              value={form.celular}
              onChangeText={(val) =>
                setForm({ ...form, celular: formatPhoneNumber(val) })
              }
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>E-mail</Text>
            <TextInput
              style={[
                styles.input,
                form.email.length > 0 &&
                !validateEmail(form.email) && { borderColor: "red" },
              ]}
              placeholder="Seu e-mail"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={form.email}
              onChangeText={(val) => setForm({ ...form, email: val })}
            />
            {form.email.length > 0 && !validateEmail(form.email) && (
              <Text style={{ color: "red", fontSize: 12 }}>
                O e-mail precisa ser válido!
              </Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Sua senha"
              placeholderTextColor="#999"
              secureTextEntry
              value={form.senha}
              onChangeText={(val) => setForm({ ...form, senha: val })}
            />

            <View style={styles.passwordRules}>
              <Text style={form.senha.length >= 6 ? styles.ruleValid : styles.ruleInvalid}>
                • Mínimo 6 caracteres
              </Text>
              <Text style={/[A-Z]/.test(form.senha) ? styles.ruleValid : styles.ruleInvalid}>
                • Uma letra maiúscula
              </Text>
              <Text style={/[a-z]/.test(form.senha) ? styles.ruleValid : styles.ruleInvalid}>
                • Uma letra minúscula
              </Text>
              <Text style={/[^A-Za-z0-9]/.test(form.senha) ? styles.ruleValid : styles.ruleInvalid}>
                • Um caractere especial (ex: !@#$%)
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.btnFinalizar} onPress={handleSignUp}>
            <Text style={styles.btnText}>CRIAR CONTA</Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OU</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity style={styles.btnGoogle} onPress={handleGoogleRegister}>
            <AntDesign name="google" size={22} color="#DB4437" style={styles.googleIcon} />
            <Text style={styles.btnGoogleText}>Registrar com a Google</Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Já possui conta? </Text>
            <Link href="/login">
              <TouchableOpacity>
                <Text style={styles.linkText}>Realize o login!</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      </View>
    </ImageBackground>
  );
}

const formatPhoneNumber = (text: string) => {
  const cleaned = text.replace(/\D/g, ""); // Remove tudo que não é número
  const match = cleaned.match(/^(\d{0,2})(\d{0,5})(\d{0,4})$/);

  if (!match) return cleaned;

  if (!match[2]) return match[1];
  return `(${match[1]}) ${match[2]}${match[3] ? "-" + match[3] : ""}`;
};

// Validação básica de e-mail
const validateEmail = (email: string) => {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "space-between",
    paddingHorizontal: "10%",
    paddingVertical: 50,
  },
  header: {
    alignItems: "center",
    marginTop: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#FFF",
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#CCC",
    marginTop: 10,
  },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    color: "#007BFF",
    fontWeight: "bold",
    marginBottom: 5,
    marginLeft: 5,
  },
  input: {
    backgroundColor: "#F0F0F0",
    height: 50,
    borderRadius: 10,
    paddingHorizontal: 15,
    fontSize: 16,
    color: "#333",
    borderWidth: 1,
    borderColor: "#DDD",
  },
  btnFinalizar: {
    backgroundColor: "#007BFF",
    height: 55,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
  },
  btnText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 15,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#DDD",
  },
  dividerText: {
    marginHorizontal: 10,
    color: "#666",
    fontWeight: "bold",
    fontSize: 12,
  },
  btnGoogle: {
    backgroundColor: "#FFF",
    height: 55,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
    borderWidth: 1,
    borderColor: "#DDD",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    elevation: 2,
  },
  googleIcon: {
    marginRight: 10,
  },
  btnGoogleText: {
    color: "#333",
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  btnVoltar: {
    marginTop: 20,
    alignItems: "center",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 25,
  },
  footerText: {
    color: "#555",
    fontSize: 15,
  },
  linkText: {
    color: "#007BFF",
    fontSize: 15,
    fontWeight: "bold",
    textDecorationLine: "underline",
  },
  passwordRules: {
    marginTop: 8,
    marginLeft: 4,
  },
  ruleValid: {
    color: "#2E7D32",
    fontSize: 12,
    marginBottom: 2,
  },
  ruleInvalid: {
    color: "#C62828",
    fontSize: 12,
    marginBottom: 2,
  },
});
