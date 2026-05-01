# Excel Database Manager (AngularJS)

An AngularJS application for uploading Excel files and converting them into searchable databases. This is a recreation of the original Flask application using AngularJS frontend with Node.js backend.

## Features

- **Drag & Drop Upload**: Intuitive file upload with drag-and-drop interface
- **Excel Processing**: Converts Excel files (.xlsx, .xls) to SQLite databases
- **Database Management**: View, search, and delete uploaded databases
- **Data Export**: Export database contents to CSV format
- **Responsive Design**: Modern UI with Bootstrap 5
- **Real-time Progress**: Upload progress indicators

## Tech Stack

- **Frontend**: AngularJS 1.8.3, Bootstrap 5, Font Awesome
- **Backend**: Node.js, Express.js
- **Database**: SQLite3 with Sequelize ORM
- **File Processing**: Multer for uploads, XLSX for Excel parsing

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm start
```

3. Open your browser and navigate to:
```
http://localhost:3000
```

## Usage

1. **Upload Excel File**:
   - Navigate to the upload page
   - Drag and drop an Excel file or click to select
   - The file will be processed and converted to a database

2. **View Databases**:
   - Go to the Databases page to see all uploaded files
   - Search databases by filename
   - Click "View" to see database contents

3. **Manage Data**:
   - View database contents in a table format
   - Export data to CSV
   - Delete databases when no longer needed

## API Endpoints

- `GET /api/databases` - Get all upload records
- `POST /api/upload` - Upload and process Excel file
- `GET /api/database/:id` - Get database contents
- `DELETE /api/database/:id` - Delete database
- `GET /api/search?q=query` - Search databases

## File Structure

```
angular-flaskdash/
├── public/
│   ├── css/
│   │   └── style.css          # Custom styles
│   ├── js/
│   │   ├── app.js            # AngularJS app module
│   │   └── controllers.js    # AngularJS controllers
│   ├── views/
│   │   ├── upload.html       # Upload page
│   │   ├── databases.html    # Database list
│   │   └── database-view.html # Database viewer
│   └── index.html            # Main HTML file
├── uploads/                  # Generated database files
├── package.json              # Dependencies
└── server.js                 # Node.js backend
```

## Development

To run in development mode with auto-restart:
```bash
npm run dev
```

## Notes

- Each Excel upload creates a unique SQLite database with timestamp
- Database files are stored in the `/uploads` directory
- The application supports both .xlsx and .xls formats
- All data processing happens on the server side for security
