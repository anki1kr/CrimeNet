const fs = require("fs");
const path = require("path");

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) { 
            results = results.concat(walk(file));
        } else { 
            if (file.endsWith(".test.ts")) results.push(file);
        }
    });
    return results;
}

const files = walk("src");
for (const file of files) {
    let content = fs.readFileSync(file, "utf8");
    let original = content;

    content = content.replace(/submitArgs\[(\d+)\]/g, "submitArgs![$1]");
    content = content.replace(/plausibleCandidates\[0\]\.person/g, "plausibleCandidates[0]!.person");
    content = content.replace(/match\[1\]/g, "match![1]");
    content = content.replace(/const args = mockTx\.run\.mock\.calls\[0\]/g, "const args = mockTx.run.mock.calls[0] as any[]");
    content = content.replace(/args\[0\]/g, "args![0]");
    content = content.replace(/args\[1\]/g, "args![1]");
    content = content.replace(/mockRes\.json\(\)\)/g, "mockRes.json() as any)");

    if (content !== original) {
        fs.writeFileSync(file, content);
        console.log("Fixed " + file);
    }
}

