# TA-11 — Simulasi Sistem Kaku (Stiff ODEs): Reaksi Robertson

- `ta11_stiff_robertson.ipynb` — notebook: model, analisis kekakuan, kegagalan Euler/RK4, solve_ivp (RK45, RK23, Radau, BDF, LSODA)
- `index.html`, `app.js`, `ui.js`, `data/ref.json` — aplikasi web statis (Euler, RK4, Backward Euler manual dalam JavaScript vs referensi Radau)
- `figures/` — gambar hasil notebook

Jalankan notebook: `pip install -r requirements.txt`, lalu `jupyter notebook`.
Deploy: `npx vercel --prod` dari folder ini (preset "Other", tanpa build), atau import repo di vercel.com.
