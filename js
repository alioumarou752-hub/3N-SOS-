
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signupForm");
  const client = window.supabaseClient;

  if (!form) {
    alert("Formulaire d'inscription introuvable.");
    return;
  }

  const submitButton = form.querySelector('[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!client) {
      alert("Connexion Supabase introuvable. Vérifie config.js et supabase.js.");
      return;
    }

    const firstName = document.getElementById("firstName").value.trim();
    const lastName = document.getElementById("lastName").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const email = document.getElementById("email").value.trim();
    const district = document.getElementById("district").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!firstName || !lastName || !phone || !email || !district || !password || !confirmPassword) {
      alert("Remplis tous les champs obligatoires.");
      return;
    }

    const cleanPhone = phone.replace(/[\s-]/g, "");

    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
      alert("Entre un numéro de téléphone valide.");
      return;
    }

    if (password.length < 8) {
      alert("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Les deux mots de passe ne correspondent pas.");
      return;
    }

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Création du compte...";
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.toLowerCase(),
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            phone: cleanPhone,
            district,
            vehicle_type: "Moto",
            role: "driver"
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        await client.auth.signOut();
        alert("Compte créé ! Ton inscription est en attente de validation par 3N SOS.");
        window.location.href = "connexion.html";
      } else {
        alert("Compte créé ! Consulte tes e-mails pour confirmer ton adresse.");
      }

    } catch (error) {
      console.error(error);
      alert("Erreur d'inscription : " + error.message);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Créer mon compte →";
      }
    }
  });
});
      
