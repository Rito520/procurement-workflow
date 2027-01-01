const fs=require('node:fs');fs.writeFileSync('index.html',fs.readFileSync('page.html','utf8').replace('/*WORKFLOW*/',()=>fs.readFileSync('workflow.js','utf8')))
