const contractABI = [
    "function issueDocument(bytes32 _docHash, string _studentId, string _studentName, string _docType, string _courseName, string _docData, string _issuerName) external",
    "function verifyDocument(bytes32 _docHash) external view returns (bool, string, string, string, string, uint256)",
    "function getStudentDocuments(string _studentId) external view returns (bytes32[])"
];

let provider, signer, contract;

async function connectWallet() {
    if (typeof window.ethereum === "undefined") { alert("Install MetaMask!"); return; }
    try {
        await window.ethereum.request({ method: "eth_requestAccounts" });
        provider = new ethers.BrowserProvider(window.ethereum);
        signer = await provider.getSigner();
        contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);
        
        const address = await signer.getAddress();
        document.getElementById("walletAddress").innerText = "Connected: " + address.substring(0,6) + "...";
        document.getElementById("connectWallet").style.display = "none";
    } catch (err) { console.error(err); alert("Connection failed"); }
}

document.getElementById("issueForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!contract) return alert("Connect Wallet first!");

    const name = document.getElementById("studentName").value;
    const id = document.getElementById("studentId").value;
    const type = document.getElementById("docType").value;
    const course = document.getElementById("courseName").value;
    const data = document.getElementById("docData").value;
    const issuer = "Axis Colleges"; 

    // Anti-Photoshop: Hash ALL the data
    const dataString = JSON.stringify({ name, id, type, course, data, issuer });
    const dataBytes = ethers.toUtf8Bytes(dataString);
    const hash = ethers.keccak256(dataBytes);

    try {
        const tx = await contract.issueDocument(hash, id, name, type, course, data, issuer);
        document.getElementById("issueResult").innerHTML = "⏳ Issuing...";
        document.getElementById("issueResult").classList.remove("hidden");
        await tx.wait();
        document.getElementById("issueResult").innerHTML = `✅ <b>Issued!</b><br>Hash: ${hash}<br><small>Save this hash!</small>`;
    } catch (err) { console.error(err); alert("Transaction failed: " + err.message); }
});

async function verifyDocument() {
    if (!contract) return alert("Connect Wallet first!");
    const hashInput = document.getElementById("verifyHash").value.trim();
    if (!hashInput) return alert("Please enter a document hash.");

    // Normalize and validate hash input
    let hash;
    try {
        // This will throw if the string is not a valid 32‑byte hex
        const bytes = ethers.getBytes(hashInput);
        if (bytes.length !== 32) {
            throw new Error("Hash must be 32 bytes (bytes32).");
        }
        hash = ethers.hexlify(bytes); // normalized 0x... hex string
    } catch (e) {
        console.error("Invalid hash input:", e);
        alert("Invalid hash format. Please paste the exact 0x... hash shown when issuing the document.");
        return;
    }

    try {
        console.log("Verifying hash:", hash);
        const result = await contract.verifyDocument(hash);
        console.log("Verification result:", result);
        const resultBox = document.getElementById("verifyResult");
        resultBox.classList.remove("hidden");

        const exists = Number(result[5]) !== 0; // issuedDate > 0 means it exists

        if (!exists) {
            resultBox.innerHTML = `<div style="color: red;">❌ No document found for this hash on the current network/contract.</div>`;
        } else if (result[0] === true) {
            resultBox.innerHTML = `
                <div style="color: green; border: 1px solid green; padding: 10px; border-radius: 8px;">
                    ✅ <b>VALID DOCUMENT</b><br>
                    Name: ${result[1]}<br>Type: ${result[2]}<br>Data: ${result[3]}<br>
                    Date: ${new Date(Number(result[5]) * 1000).toLocaleDateString()}
                </div>`;
        } else {
            resultBox.innerHTML = `<div style="color: red;">❌ Document found but marked as invalid.</div>`;
        }
    } catch (err) {
        console.error("Verification error:", err);
        alert("Verification failed: " + (err?.reason || err?.message || "Unknown error"));
    }
}

async function loadDashboard() {
    if (!contract) return alert("Connect Wallet first!");
    const id = document.getElementById("dashboardId").value;
    const list = document.getElementById("certList");
    list.innerHTML = "⏳ Loading...";

    try {
        const hashes = await contract.getStudentDocuments(id);
        list.innerHTML = "";
        if (hashes.length === 0) list.innerHTML = "No documents found.";

        for (let hash of hashes) {
            const doc = await contract.verifyDocument(hash);
            list.innerHTML += `
                <div class="card" style="margin-top:10px; border-left: 4px solid #4F46E5;">
                    <h4>${doc[2]}</h4>
                    <p>${doc[1]} - ${doc[3]}</p>
                    <small style="color:gray">${hash}</small>
                </div>`;
        }
    } catch (err) { console.error(err); list.innerHTML = "Error loading."; }
}

window.showTab = function(id) {
    document.querySelectorAll('.tab-content').forEach(d => d.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
};

document.getElementById("connectWallet").addEventListener("click", connectWallet);