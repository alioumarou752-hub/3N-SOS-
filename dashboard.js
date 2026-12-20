
document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;

  if (!client) {
    alert("Connexion au serveur impossible.");
    return;
  }

  // Vérifier la connexion
  const { data: authData, error: authError } =
    await client.auth.getUser();

  if (authError || !authData.user) {
    window.location.href = "connexion.html";
    return;
  }

  const user = authData.user;

  // Récupérer le profil
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("first_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Erreur profil :", profileError);
  }

  // Vérifier le compte livreur
  const { data: driver, error: driverError } = await client
    .from("driver_profiles")
    .select("status,is_available")
    .eq("user_id", user.id)
    .maybeSingle();

  if (driverError || !driver || driver.status !== "approved") {
    alert("Ton compte livreur n'est pas encore approuvé.");
    await client.auth.signOut();
    window.location.href = "connexion.html";
    return;
  }

  // Message de bienvenue
  const welcome = document.getElementById("welcomeName");

  if (welcome) {
    welcome.textContent = profile?.first_name || "Livreur";
  }

  // Gestion de la disponibilité
  const availabilityButton =
    document.getElementById("availabilityBtn");

  const availabilityText =
    document.getElementById("availabilityStatus");

  let isAvailable = driver.is_available;

  function updateAvailabilityDisplay() {
    if (availabilityButton) {
      availabilityButton.textContent = isAvailable
        ? "Passer hors ligne"
        : "Devenir disponible";

      availabilityButton.disabled = false;
    }

    if (availabilityText) {
      availabilityText.textContent = isAvailable
        ? "Tu es disponible pour recevoir des commandes."
        : "Tu es actuellement hors ligne.";
    }
  }

  updateAvailabilityDisplay();

  if (availabilityButton) {
    availabilityButton.addEventListener("click", async () => {
      availabilityButton.disabled = true;

      const nextValue = !isAvailable;

      const { data, error } = await client.rpc(
        "set_driver_availability",
        { p_available: nextValue }
      );

      if (error) {
        alert("Impossible de modifier ta disponibilité : " + error.message);
        updateAvailabilityDisplay();
        return;
      }

      isAvailable =
        typeof data === "boolean" ? data : nextValue;

      updateAvailabilityDisplay();
    });
  }

  // Récupérer uniquement les commandes attribuées à ce livreur
  const { data: myOrders, error: ordersError } = await client
    .from("delivery_orders")
    .select("id,status")
    .eq("assigned_driver_id", user.id);

  if (ordersError) {
    console.error("Erreur commandes :", ordersError);

    alert(
      "Impossible de récupérer les statistiques des commandes : " +
      ordersError.message
    );

    return;
  }

  const orders = myOrders || [];

  // Commandes attribuées qui attendent le démarrage
  const newOrders = orders.filter(order =>
    order.status === "accepted"
  );

  // Livraisons terminées
  const completedOrders = orders.filter(order =>
    order.status === "delivered"
  );

  // Livraisons actuellement en cours
  const activeOrders = orders.filter(order =>
    order.status === "in_delivery"
  );

  // Afficher les statistiques
  const newOrdersCount =
    document.getElementById("newOrdersCount");

  const completedCount =
    document.getElementById("completedCount");

  const activeCount =
    document.getElementById("activeOrdersCount");

  if (newOrdersCount) {
    newOrdersCount.textContent = newOrders.length;
  }

  if (completedCount) {
    completedCount.textContent = completedOrders.length;
  }

  if (activeCount) {
    activeCount.textContent = activeOrders.length;
  }

  // Déconnexion
  const logoutButton = document.getElementById("logoutBtn");

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;

      const { error } = await client.auth.signOut();

      if (error) {
        alert("Impossible de se déconnecter : " + error.message);
        logoutButton.disabled = false;
        return;
      }

      window.location.href = "connexion.html";
    });
  }
});
