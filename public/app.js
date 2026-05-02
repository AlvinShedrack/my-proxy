const proxyStatus = document.getElementById("proxyStatus");
const proxyPort = document.getElementById("proxyPort");
const proxyUsername = document.getElementById("proxyUsername");
const proxyPassword = document.getElementById("proxyPassword");
const addressList = document.getElementById("addressList");

async function loadProxyStatus() {
  try {
    const response = await fetch("/api/status");

    if (!response.ok) {
      throw new Error("Failed to load proxy status");
    }

    const data = await response.json();

    proxyStatus.textContent = "Running";
    proxyStatus.style.color = "green";

    proxyPort.textContent = data.proxyPort;
    proxyUsername.textContent = data.username;
    proxyPassword.textContent = data.password;

    renderAddresses(data.addresses, data.proxyPort);
  } catch (error) {
    proxyStatus.textContent = "Offline";
    proxyStatus.style.color = "red";
    addressList.innerHTML = `
      <p class="muted">
        Proxy service is not reachable. Make sure Node.js server is running.
      </p>
    `;
  }
}

function renderAddresses(addresses, port) {
  if (!addresses || addresses.length === 0) {
    addressList.innerHTML = `
      <p class="muted">
        No network address found. Make sure Wi-Fi is connected.
      </p>
    `;
    return;
  }

  addressList.innerHTML = "";

  addresses.forEach((item) => {
    const proxyAddress = `${item.address}:${port}`;

    const div = document.createElement("div");
    div.className = "address-item";

    div.innerHTML = `
      <strong>${item.name}</strong>
      <span>${proxyAddress}</span>
      <br />
      <button class="copy-btn" data-value="${proxyAddress}">
        Copy Proxy Address
      </button>
    `;

    addressList.appendChild(div);
  });

  document.querySelectorAll(".copy-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const value = button.getAttribute("data-value");

      try {
        await navigator.clipboard.writeText(value);
        button.textContent = "Copied";
        setTimeout(() => {
          button.textContent = "Copy Proxy Address";
        }, 1500);
      } catch (error) {
        alert("Could not copy. Please copy manually: " + value);
      }
    });
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js");
  });
}

loadProxyStatus();

setInterval(loadProxyStatus, 5000);