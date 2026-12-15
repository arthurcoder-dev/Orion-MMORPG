module.exports={testDir:'tests',workers:1,use:{baseURL:'http://localhost:3100',launchOptions:{executablePath:process.env.CHROME||undefined}},
webServer:{command:'PORT=3100 DATA_DIR=/tmp/mmo-test node server.js',url:'http://localhost:3100/health'}};
