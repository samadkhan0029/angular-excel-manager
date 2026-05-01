const express = require('express');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { Sequelize, DataTypes } = require('sequelize');
const XLSX = require('xlsx');
const cors = require('cors');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:58124'],
    credentials: true
}));
app.use(express.json());
app.use(express.static('public'));

// Log all requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url} - ${new Date().toISOString()}`);
  console.log('Headers:', req.headers);
  next();
});

// Database setup for upload records
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './uploads_master.db',
  logging: false
});

const UploadRecord = sequelize.define('UploadRecord', {
  filename: {
    type: DataTypes.STRING,
    allowNull: false
  },
  db_path: {
    type: DataTypes.STRING,
    allowNull: false
  },
  upload_time: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
});

// Initialize database
sequelize.sync();

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    cb(null, `${path.parse(file.originalname).name}_${timestamp}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    console.log('File received:', file.originalname, 'MIME type:', file.mimetype);
    // Check file extension primarily, MIME type secondarily
    const ext = path.extname(file.originalname).toLowerCase();
    
    // Allow files with correct extension regardless of MIME type
    if (ext === '.xlsx' || ext === '.xls') {
      console.log('Accepted file based on extension:', ext);
      cb(null, true);
    } else {
      console.log('Rejected file:', file.originalname, 'Extension:', ext, 'MIME type:', file.mimetype);
      cb(new Error('Invalid file format. Only Excel files (.xlsx, .xls) are allowed.'));
    }
  }
});

// API Routes

// Get all upload records
app.get('/api/databases', async (req, res) => {
  try {
    const records = await UploadRecord.findAll({
      order: [['upload_time', 'DESC']]
    });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload Excel file
app.post('/api/upload', upload.single('file'), async (req, res) => {
  console.log('=== UPLOAD REQUEST RECEIVED ===');
  console.log('Request headers:', req.headers);
  console.log('Request body keys:', Object.keys(req.body));
  console.log('Request file:', req.file);
  
  try {
    if (!req.file) {
      console.log('ERROR: No file received in request');
      return res.status(400).json({ error: 'No file uploaded' });
    }

    console.log('File details:', {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path
    });

    // Read Excel file
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);

    // Create database name
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dbFileName = `${path.parse(req.file.originalname).name}_${timestamp}.db`;
    const dbPath = path.join('uploads', dbFileName);

    // Create SQLite database for Excel data
    const db = new sqlite3.Database(dbPath);

    // Create table based on Excel columns
    if (data.length > 0) {
      const columns = Object.keys(data[0]);
      // Sanitize column names - replace spaces and special chars, wrap in quotes
      const sanitizedColumns = columns.map(col => {
        const cleanName = col.replace(/[^a-zA-Z0-9_]/g, '_');
        return `"${cleanName}" TEXT`;
      });
      
      const createTableSQL = `
        CREATE TABLE data (
          row_id INTEGER PRIMARY KEY AUTOINCREMENT,
          ${sanitizedColumns.join(', ')}
        )
      `;
      
      console.log('Creating table with SQL:', createTableSQL);
      
      db.run(createTableSQL, (err) => {
        if (err) {
          console.error('Error creating table:', err);
          return res.status(500).json({ error: 'Error creating database table' });
        }

        // Insert data
        const cleanColumnNames = columns.map(col => {
          const cleanName = col.replace(/[^a-zA-Z0-9_]/g, '_');
          return `"${cleanName}"`;
        });
        
        const stmt = db.prepare(`INSERT INTO data (${cleanColumnNames.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`);
        
        data.forEach(row => {
          const values = columns.map(col => row[col] || null);
          stmt.run(values);
        });
        
        stmt.finalize();
        db.close();

        // Save upload record
        UploadRecord.create({
          filename: dbFileName,
          db_path: dbPath
        }).then(record => {
          // Clean up uploaded Excel file
          fs.unlinkSync(req.file.path);
          res.json({ success: true, record });
        });
      });
    } else {
      fs.unlinkSync(req.file.path);
      res.status(400).json({ error: 'Excel file is empty' });
    }
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get database content
app.get('/api/database/:id', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    
    // Always read from the 'data' table
    db.all(`PRAGMA table_info(data)`, (err, columns) => {
      if (err) {
        db.close();
        return res.status(500).json({ error: err.message });
      }

      if (columns.length === 0) {
        db.close();
        return res.status(404).json({ error: 'Data table not found' });
      }

      const columnNames = columns.map(col => col.name);
      
      db.all(`SELECT * FROM data`, (err, rows) => {
        db.close();
        
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        res.json({
          columns: columnNames,
          rows: rows,
          db_name: record.filename
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete database
app.delete('/api/database/:id', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    // Delete database file
    if (fs.existsSync(record.db_path)) {
      fs.unlinkSync(record.db_path);
    }

    // Delete record from database
    await record.destroy();
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search databases
app.get('/api/search', async (req, res) => {
  try {
    const query = req.query.q || '';
    const records = await UploadRecord.findAll({
      where: {
        filename: {
          [Sequelize.Op.like]: `%${query}%`
        }
      },
      order: [['upload_time', 'DESC']]
    });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new row to database
app.post('/api/database/:id/row', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    const rowData = req.body;

    // Get column names
    db.all("SELECT name FROM sqlite_master WHERE type='table' AND name='data'", (err, tables) => {
      if (err || tables.length === 0) {
        db.close();
        return res.status(500).json({ error: 'Table not found' });
      }

      db.all(`PRAGMA table_info(data)`, (err, columns) => {
        if (err) {
          db.close();
          return res.status(500).json({ error: err.message });
        }

        const columnNames = columns.map(col => col.name).filter(name => name !== 'row_id');
        const placeholders = columnNames.map(() => '?').join(', ');
        const values = columnNames.map(col => rowData[col] || null);

        const sql = `INSERT INTO data (${columnNames.join(', ')}) VALUES (${placeholders})`;
        
        db.run(sql, values, function(err) {
          db.close();
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json({ success: true, rowId: this.lastID });
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update row in database
app.put('/api/database/:id/row/:rowId', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    const rowData = req.body;
    const rowId = req.params.rowId;

    // Get column names
    db.all(`PRAGMA table_info(data)`, (err, columns) => {
      if (err) {
        db.close();
        return res.status(500).json({ error: err.message });
      }

      const columnNames = columns.map(col => col.name).filter(name => name !== 'row_id');
      const setClause = columnNames.map(col => `${col} = ?`).join(', ');
      const values = columnNames.map(col => rowData[col] || null);
      values.push(rowId);

      const sql = `UPDATE data SET ${setClause} WHERE row_id = ?`;
      
      db.run(sql, values, function(err) {
        db.close();
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, changes: this.changes });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete row from database
app.delete('/api/database/:id/row/:rowId', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    const rowId = req.params.rowId;

    const sql = `DELETE FROM data WHERE row_id = ?`;
    
    db.run(sql, [rowId], function(err) {
      db.close();
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ success: true, changes: this.changes });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new column to database
app.post('/api/database/:id/column', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    const columnName = req.body.columnName;

    if (!columnName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(columnName)) {
      db.close();
      return res.status(400).json({ error: 'Invalid column name' });
    }

    const sql = `ALTER TABLE data ADD COLUMN "${columnName}" TEXT`;
    
    db.run(sql, function(err) {
      db.close();
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ success: true });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete column from database
app.delete('/api/database/:id/column/:columnName', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const db = new sqlite3.Database(record.db_path);
    const columnName = req.params.columnName;

    // SQLite doesn't support DROP COLUMN directly, so we need to recreate the table
    db.all(`PRAGMA table_info(data)`, (err, columns) => {
      if (err) {
        db.close();
        return res.status(500).json({ error: err.message });
      }

      const remainingColumns = columns.filter(col => col.name !== columnName && col.name !== 'row_id');
      
      // Check if there are any columns left after deletion
      if (remainingColumns.length === 0) {
        db.close();
        return res.status(400).json({ error: 'Cannot delete the last data column. At least one data column must remain.' });
      }
      
      const columnNames = remainingColumns.map(col => `"${col.name}"`).join(', ');
      const tempTable = `temp_data_${Date.now()}`;

      console.log('Remaining columns:', remainingColumns.map(col => col.name));
      console.log('Column names for SQL:', columnNames);

      // Create temporary table
      const createTempSQL = `CREATE TABLE ${tempTable} (row_id INTEGER PRIMARY KEY AUTOINCREMENT, ${columnNames})`;
      console.log('Create temp table SQL:', createTempSQL);
      
      db.run(createTempSQL, (err) => {
        if (err) {
          console.error('Error creating temp table:', err);
          db.close();
          return res.status(500).json({ error: err.message });
        }

        // Copy data to temp table
        const copySQL = `INSERT INTO ${tempTable} (row_id, ${columnNames}) SELECT row_id, ${columnNames} FROM data`;
        console.log('Copy data SQL:', copySQL);
        
        db.run(copySQL, (err) => {
          if (err) {
            console.error('Error copying data:', err);
            db.close();
            return res.status(500).json({ error: err.message });
          }

          // Drop original table and rename temp table
          db.run(`DROP TABLE data`, (err) => {
            if (err) {
              console.error('Error dropping original table:', err);
              db.close();
              return res.status(500).json({ error: err.message });
            }

            db.run(`ALTER TABLE ${tempTable} RENAME TO data`, (err) => {
              if (err) {
                console.error('Error renaming temp table:', err);
                db.close();
                return res.status(500).json({ error: err.message });
              }
              console.log('Column deletion successful');
              res.json({ success: true });
            });
          });
        });
      });
    });
  } catch (error) {
    console.error('Error in delete column:', error);
    res.status(500).json({ error: error.message });
  }
});

// Download SQLite database file
app.get('/api/download-db/:id', async (req, res) => {
  try {
    const record = await UploadRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Database not found' });
    }

    const dbPath = record.db_path;
    const fileName = record.filename;

    // Check if file exists
    if (!fs.existsSync(dbPath)) {
      return res.status(404).json({ error: 'Database file not found' });
    }

    // Set appropriate headers for SQLite file download
    res.setHeader('Content-Type', 'application/x-sqlite3');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', fs.statSync(dbPath).size);

    // Stream the file to the client
    const fileStream = fs.createReadStream(dbPath);
    fileStream.pipe(res);

    fileStream.on('error', (err) => {
      console.error('Error streaming database file:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error downloading database file' });
      }
    });

  } catch (error) {
    console.error('Error in download-db endpoint:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
