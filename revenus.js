
document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const message = document.getElementById("incomeMessage");
  const content = document.getElementById("incomeContent");

  function showMessage(text) {
    if (message) {
      message.textContent = text;
      message.hidden = false;
    }
    if (content) content.hidden = true;
  }

  if (!client || !message || !content) {
    console.error("Éléments de la page revenus introuvables.");
    return;
  }

  showMessage("Chargement de tes revenus...");

  try {
    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "connexion.html";
      return;
    }

    const user = authData.user;

    const { data: driver, error: driverError } = await client
      .from("driver_profiles")
      .select("status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (driverError || !driver || driver.status !== "approved") {
      showMessage("Ton compte livreur n'est pas encore autorisé.");
      return;
    }

    const { data: orders, error } = await client
      .from("delivery_orders")
      .select("id, status, distance_km, driver_earning, created_at")
      .eq("assigned_driver_id", user.id)
      .eq("status", "delivered")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error(error);
      showMessage("Impossible de charger tes revenus.");
      return;
    }

    const completedOrders = orders || [];

    const calculatedOrders = completedOrders.filter(
      order => order.driver_earning !== null
        && order.driver_earning !== undefined
    );

    const pendingOrders = completedOrders.filter(
      order => order.driver_earning === null
        || order.driver_earning === undefined
    );

    const total = calculatedOrders.reduce(
      (sum, order) => sum + Number(order.driver_earning),
      0
    );

    const completedCount = document.getElementById("completedCount");
    const totalIncome = document.getElementById("totalIncome");
    const paymentStatus = document.getElementById("paymentStatus");

    if (completedCount) {
      completedCount.textContent = completedOrders.length;
    }

    if (totalIncome) {
      totalIncome.textContent =
        total.toLocaleString("fr-FR") + " FCFA";
    }

    if (paymentStatus) {
      paymentStatus.textContent =
        calculatedOrders.length + " gain(s) calculé(s)";
    }

    content.innerHTML = "";

    const detailSection = document.createElement("section");
    detailSection.className = "income-card";

    const heading = document.createElement("h2");
    heading.textContent = "Détail de mes gains";
    detailSection.appendChild(heading);

    if (pendingOrders.length > 0) {
      const notice = document.createElement("p");
      notice.textContent =
        pendingOrders.length +
        " livraison(s) terminée(s) attendent encore la validation de leur distance.";
      detailSection.appendChild(notice);
    }

    if (completedOrders.length === 0) {
      const empty = document.createElement("p");
      empty.textContent =
        "Tu n'as pas encore de livraison terminée.";
      detailSection.appendChild(empty);
    }

    completedOrders.forEach(order => {
      const item = document.createElement("div");
      item.className = "income-detail";

      const date = order.created_at
        ? new Date(order.created_at).toLocaleDateString("fr-FR")
        : "Date inconnue";

      const title = document.createElement("strong");
      title.textContent = "Livraison du " + date;

      const distance = document.createElement("p");
      distance.textContent =
        "Distance : " +
        (order.distance_km === null
          ? "En attente de validation"
          : Number(order.distance_km).toLocaleString("fr-FR") + " km");

      const earning = document.createElement("p");
      earning.className = "income-amount";
      earning.textContent =
        order.driver_earning === null
          ? "Gain : en attente de calcul"
          : "Gain : " +
            Number(order.driver_earning).toLocaleString("fr-FR") +
            " FCFA";

      item.append(title, distance, earning);
      detailSection.appendChild(item);
    });

    content.appendChild(detailSection);

    message.hidden = true;
    content.hidden = false;

  } catch (error) {
    console.error("Erreur revenus :", error);
    showMessage("Une erreur est survenue lors du chargement de tes revenus.");
  }
});

