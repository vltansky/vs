const fs = require('fs');

function grep(pattern, file) {
  return new Promise((resolve, reject) => {
    fs.readFile(file, 'utf8', (err, text) => {
      if (err) return reject(err);
      const matches = [];
      text.split('\n').forEach((line, i) => {
        if (line.includes(pattern)) matches.push({ lineNo: i + 1, line });
      });
      resolve(matches);
    });
  });
}

module.exports = { grep };
