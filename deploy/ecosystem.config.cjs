// pm2 start deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    { name: "phone-bazaar", script: "npm", args: "start", env: { PORT: "3000", NODE_ENV: "production" } },
    { name: "phone-bot", script: "npm", args: "run bot", kill_timeout: 25000 /* boshlangan yuklash tugashini kutadi */, env: { NODE_ENV: "production" } },
  ],
};
