// ==========================================
// 1. SUPABASE INITIALIZATION
// ==========================================
const supabaseUrl = 'https://kilapbockdkqcghyznbc.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtpbGFwYm9ja2RrcWNnaHl6bmJjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyODg2ODcsImV4cCI6MjA5Mjg2NDY4N30.z_PeP0_m1RWNr2Q8zCmkKTa1qliiyjGL2ivY2RI4ws4'; 
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

// State variables
let currentUser = null;
let currentRole = null;
let cachedOffers = [];

// ==========================================
// 2. UI MODAL & TAB FUNCTIONS
// ==========================================
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function switchTab(tabId) {
    const modal = event.target.closest('.modal');
    modal.querySelectorAll('.form-tab').forEach(t => t.classList.remove('active'));
    modal.querySelectorAll('.form-content').forEach(c => c.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(tabId).classList.add('active');
}

// Close modal if clicked outside the box
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
}

// ==========================================
// 3. FETCH & DISPLAY OFFERS
// ==========================================
function getCategoryIcon(category) {
    const icons = { 'clothing': '👕', 'mobile': '📱', 'laptop': '💻', 'electronics': '📺', 'home': '🏠', 'beauty': '💄' };
    return icons[category] || '🎁';
}

async function fetchRealOffers() {
    try {
        const { data: offers, error } = await supabaseClient
            .from('offers')
            .select('*, vendors(business_name)')
            .eq('status', 'active');

        if (error) throw error;
        cachedOffers = offers || [];

        const grid = document.getElementById('offersGrid');
        if (!grid) return;

        if (cachedOffers.length === 0) {
            grid.innerHTML = '<p style="text-align:center; grid-column:1/-1;">No offers found in database.</p>';
            return;
        }

        grid.innerHTML = cachedOffers.map(offer => `
            <div class="offer-card">
                <div class="offer-image">${getCategoryIcon(offer.category)}</div>
                <div class="offer-content">
                    <span class="offer-badge">${offer.discount}% OFF</span>
                    <h3 class="offer-title">${offer.title}</h3>
                    <p>${offer.description}</p>
                    <div style="margin-top:1rem;">
                        <span class="offer-price">৳${offer.price}</span>
                        <p style="font-size:0.8rem; color:#666;">By ${offer.vendors?.business_name || 'Vendor'}</p>
                    </div>
                </div>
            </div>
        `).join('');

    } catch (error) {
        console.error("Error fetching offers:", error.message);
    }
}

// ==========================================
// 4. SIGN UP FUNCTION
// ==========================================
async function handleSignup(event, type) {
    event.preventDefault();
    const btn = event.target.querySelector('button');
    btn.textContent = "Creating Account...";

    try {
        let email, password;

        if (type === 'consumer') {
            email = document.getElementById('consumer-signup-email').value;
            password = document.getElementById('consumer-signup-password').value;
        } else {
            email = document.getElementById('vendor-signup-email').value;
            password = document.getElementById('vendor-signup-password').value;
        }

        // 1. Create account in Supabase Auth
        const { data: authData, error: authError } = await supabaseClient.auth.signUp({ email, password });
        if (authError) throw authError;

        const userId = authData.user.id;

        // 2. Save role to Profiles table
        const { error: profileError } = await supabaseClient.from('profiles').insert([
            { id: userId, email: email, role: type }
        ]);
        if (profileError) throw profileError;

        // 3. If Vendor, save business details
        if (type === 'vendor') {
            const bName = document.getElementById('vendor-business-name').value;
            const bCat = document.getElementById('vendor-category').value;
            const bPhone = document.getElementById('vendor-phone').value;
            const bAddr = document.getElementById('vendor-address').value;

            const { error: vendorError } = await supabaseClient.from('vendors').insert([
                { id: userId, business_name: bName, category: bCat, phone: bPhone, address: bAddr, is_verified: false }
            ]);
            if (vendorError) throw vendorError;
        }

        alert('Account created successfully! You can now log in.');
        closeModal('signupModal');
        openModal('loginModal');

    } catch (err) {
        alert("Signup Failed: " + err.message);
    } finally {
        btn.textContent = "Create Account";
    }
}

// ==========================================
// 5. SIGN IN & DASHBOARD FUNCTIONS
// ==========================================
async function handleLogin(event, type) {
    event.preventDefault();
    const btn = event.target.querySelector('button');
    btn.textContent = "Signing in...";

    try {
        const emailId = type === 'consumer' ? 'consumer-email' : 'vendor-email';
        const passId = type === 'consumer' ? 'consumer-password' : 'vendor-password';
        const email = document.getElementById(emailId).value;
        const password = document.getElementById(passId).value;

        // Authenticate
        const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (authError) throw authError;

        // Check Profile
        const { data: profile, error: profileError } = await supabaseClient.from('profiles').select('*').eq('id', authData.user.id).single();
        if (profileError) throw profileError;

        if (profile.role !== type) {
            throw new Error(`You tried to log in as ${type}, but your role is ${profile.role}.`);
        }

        // Set global state
        currentUser = authData.user;
        currentRole = profile.role;

        alert("Logged in successfully!");
        closeModal('loginModal');
        
        // Hide Home, Show Dashboard
        document.getElementById('homeView').style.display = 'none';
        const dash = document.getElementById('dashboardView');
        dash.classList.add('active');

        document.getElementById('dashboardWelcome').textContent = `Welcome to your ${type} Dashboard`;

    } catch (err) {
        alert("Login Failed: " + err.message);
    } finally {
        btn.textContent = "Sign In";
    }
}

function logout() {
    supabaseClient.auth.signOut().then(() => {
        currentUser = null;
        currentRole = null;
        document.getElementById('homeView').style.display = 'block';
        document.getElementById('dashboardView').classList.remove('active');
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', fetchRealOffers);