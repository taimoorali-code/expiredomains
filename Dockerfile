FROM node:20

# App directory
WORKDIR /usr/src/app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install --production

# Copy rest of the project files
COPY . .

# App runs on 3000 (agar server.js kisi aur port pe run karta hai to usko change karo)
EXPOSE 3000

# Start app
CMD ["node", "server.js"]
