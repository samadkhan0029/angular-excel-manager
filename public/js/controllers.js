// Controllers for the AngularJS Application
angular.module('excelApp')

.controller('UploadController', ['$scope', '$http', '$window', function($scope, $http, $window) {
    console.log('UploadController initialized');
    $scope.baseUrl = '/api'; // Ensure baseUrl is available
    $scope.uploading = false;
    $scope.uploadProgress = 0;
    $scope.message = '';
    $scope.messageType = '';
    $scope.selectedFile = null;
    $scope.fileInfo = null;

    // Initialize drag and drop
    $scope.initDragDrop = function() {
        console.log('Initializing drag and drop');
        const dropArea = document.getElementById('drop-area');
        const fileInput = document.getElementById('fileInput');

        if (!dropArea || !fileInput) {
            console.error('Drop area or file input not found');
            return;
        }

        // Prevent default drag behaviors
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropArea.addEventListener(eventName, preventDefaults, false);
            document.body.addEventListener(eventName, preventDefaults, false);
        });

        // Highlight drop area when item is dragged over it
        ['dragenter', 'dragover'].forEach(eventName => {
            dropArea.addEventListener(eventName, highlight, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropArea.addEventListener(eventName, unhighlight, false);
        });

        // Handle dropped files
        dropArea.addEventListener('drop', handleDrop, false);

        // Handle file selection
        fileInput.addEventListener('change', function() {
            if (this.files.length > 0) {
                $scope.handleFile(this.files[0]);
            }
        });
    };

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    function highlight(e) {
        document.getElementById('drop-area').classList.add('dragover');
    }

    function unhighlight(e) {
        document.getElementById('drop-area').classList.remove('dragover');
    }

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            $scope.handleFile(files[0]);
        }
    }

    $scope.handleFile = function(file) {
        console.log('Handling file:', file);
        console.log('File name:', file.name);
        console.log('File type:', file.type);
        console.log('File size:', file.size);
        
        // Validate file type
        if (!file.name.match(/\.(xlsx|xls)$/)) {
            $scope.showMessage('Please upload an Excel file (.xlsx or .xls)', 'danger');
            return;
        }

        $scope.selectedFile = file;
        $scope.fileInfo = {
            name: file.name,
            size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
            type: file.type
        };
        $scope.showMessage('File selected: ' + file.name, 'success');
        console.log('File selected successfully:', $scope.selectedFile);
        
        // Force digest cycle if needed
        if (!$scope.$$phase) {
            $scope.$digest();
        }
    };

    $scope.uploadFile = function() {
        console.log('Upload function called');
        console.log('Selected file:', $scope.selectedFile);
        
        if (!$scope.selectedFile) {
            console.log('No file selected');
            $scope.showMessage('Please select a file first', 'warning');
            return;
        }

        console.log('Starting upload for file:', $scope.selectedFile);
        $scope.uploading = true;
        $scope.uploadProgress = 0;
        $scope.message = '';

        const formData = new FormData();
        formData.append('file', $scope.selectedFile);

        console.log('Sending request to:', $scope.baseUrl + '/upload');
        console.log('FormData has file:', formData.has('file'));

        // Use XMLHttpRequest for more reliable upload
        const xhr = new XMLHttpRequest();
        
        xhr.upload.addEventListener('progress', function(e) {
            if (e.lengthComputable) {
                $scope.uploadProgress = Math.round((e.loaded / e.total) * 100);
                
                // Force digest cycle if needed
                if (!$scope.$$phase) {
                    $scope.$digest();
                }
            }
        });

        xhr.addEventListener('load', function() {
            console.log('XHR response status:', xhr.status);
            console.log('XHR response:', xhr.responseText);
            
            $scope.uploading = false;
            
            if (xhr.status === 200) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    console.log('Upload successful:', response);
                    $scope.showMessage('File uploaded successfully!', 'success');
                    $scope.selectedFile = null;
                    $scope.fileInfo = null;
                    document.getElementById('fileInput').value = '';
                    
                    // Redirect to databases page after successful upload
                    setTimeout(function() {
                        $window.location.href = '#!/databases';
                    }, 1500);
                } catch (e) {
                    console.error('Error parsing response:', e);
                    $scope.showMessage('Upload failed: Invalid response from server', 'danger');
                }
            } else {
                console.error('Upload failed with status:', xhr.status);
                $scope.showMessage('Upload failed: Server error', 'danger');
            }
            
            // Force digest cycle if needed
            if (!$scope.$$phase) {
                $scope.$digest();
            }
        });

        xhr.addEventListener('error', function() {
            console.error('XHR error occurred');
            $scope.uploading = false;
            $scope.showMessage('Upload failed: Network error', 'danger');
            
            // Force digest cycle if needed
            if (!$scope.$$phase) {
                $scope.$digest();
            }
        });

        xhr.open('POST', $scope.baseUrl + '/upload');
        xhr.send(formData);
    };

    $scope.showMessage = function(message, type) {
        $scope.message = message;
        $scope.messageType = type;
    };

    $scope.clearMessage = function() {
        $scope.message = '';
        $scope.messageType = '';
    };
}])

.controller('DatabaseController', ['$scope', '$http', '$location', function($scope, $http, $location) {
    $scope.baseUrl = '/api'; // Ensure baseUrl is available
    $scope.databases = [];
    $scope.loading = true;
    $scope.searchQuery = '';
    $scope.filteredDatabases = [];

    $scope.loadDatabases = function() {
        $scope.loading = true;
        $http.get($scope.baseUrl + '/databases')
            .then(function(response) {
                $scope.databases = response.data;
                $scope.filteredDatabases = response.data;
                $scope.loading = false;
            })
            .catch(function(error) {
                console.error('Error loading databases:', error);
                $scope.loading = false;
            });
    };

    $scope.searchDatabases = function() {
        if (!$scope.searchQuery) {
            $scope.filteredDatabases = $scope.databases;
        } else {
            $scope.filteredDatabases = $scope.databases.filter(function(db) {
                return db.filename.toLowerCase().includes($scope.searchQuery.toLowerCase());
            });
        }
    };

    $scope.viewDatabase = function(id) {
        $location.path('/database/' + id);
    };

    $scope.deleteDatabase = function(id, filename) {
        if (confirm('Are you sure you want to delete "' + filename + '"? This action cannot be undone.')) {
            $http.delete($scope.baseUrl + '/database/' + id)
                .then(function(response) {
                    $scope.loadDatabases(); // Reload the list
                })
                .catch(function(error) {
                    console.error('Error deleting database:', error);
                    alert('Error deleting database: ' + (error.data && error.data.error ? error.data.error : 'Unknown error'));
                });
        }
    };

    $scope.formatDate = function(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    };

    $scope.getDatabaseCount = function() {
        return $scope.databases.length;
    };

    // Initialize
    $scope.loadDatabases();

    // Watch search query
    $scope.$watch('searchQuery', function() {
        $scope.searchDatabases();
    });
}])

.controller('DatabaseViewController', ['$scope', '$http', '$routeParams', '$location', function($scope, $http, $routeParams, $location) {
    $scope.baseUrl = '/api'; // Ensure baseUrl is available
    $scope.database = null;
    $scope.columns = [];
    $scope.rows = [];
    $scope.loading = true;
    $scope.dbName = '';
    
    // Data manipulation state
    $scope.editingRow = null;
    $scope.newRow = {};
    $scope.formData = {
        newColumnName: '' // Use object to avoid scope inheritance issues
    };
    $scope.showAddRowForm = false;
    $scope.showAddColumnForm = false;

    // Debug: Log initial state
    console.log('DatabaseViewController initialized');
    console.log('Initial formData.newColumnName:', $scope.formData.newColumnName);

    $scope.loadDatabase = function() {
        $scope.loading = true;
        console.log('Loading database with ID:', $routeParams.id);
        
        $http.get($scope.baseUrl + '/database/' + $routeParams.id)
            .then(function(response) {
                console.log('Database loaded:', response.data);
                $scope.database = response.data;
                $scope.columns = response.data.columns;
                $scope.rows = response.data.rows;
                $scope.dbName = response.data.db_name;
                $scope.loading = false;
                
                console.log('Final data:', {
                    columns: $scope.columns,
                    rows: $scope.rows,
                    rowsCount: $scope.rows.length,
                    loading: $scope.loading
                });
                
                // Force digest cycle to ensure UI updates
                setTimeout(function() {
                    if (!$scope.$$phase) {
                        $scope.$digest();
                    }
                    console.log('Digest cycle forced');
                }, 100);
                
                console.log('Final rows count:', $scope.rows.length);
            })
            .catch(function(error) {
                console.error('Error loading database:', error);
                $scope.loading = false;
                alert('Error loading database: ' + (error.data && error.data.error ? error.data.error : 'Unknown error'));
                
                // Force digest cycle if needed
                if (!$scope.$$phase) {
                    $scope.$digest();
                }
            });
    };

    $scope.goBack = function() {
        $location.path('/databases');
    };

    $scope.exportToCSV = function() {
        if ($scope.rows.length === 0) return;

        const headers = $scope.columns.filter(col => col !== 'row_id');
        let csv = headers.join(',') + '\n';
        
        $scope.rows.forEach(row => {
            const values = headers.map(header => {
                const value = row[header] || '';
                // Escape commas and quotes in CSV format
                if (value.toString().includes(',') || value.toString().includes('"')) {
                    return `"${value.toString().replace(/"/g, '""')}"`;
                }
                return value;
            });
            csv += values.join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = $scope.dbName.replace('.db', '') + '.csv';
        a.click();
        window.URL.revokeObjectURL(url);
    };

    $scope.exportToSQLite = function() {
        if ($scope.rows.length === 0) return;

        // Create a download link for the SQLite database file
        const dbPath = $scope.database.db_path;
        const fileName = $scope.dbName;
        
        // Use fetch to get the database file and create a download link
        fetch('/api/download-db/' + $routeParams.id)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Database file not found');
                }
                return response.blob();
            })
            .then(blob => {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                a.click();
                window.URL.revokeObjectURL(url);
            })
            .catch(error => {
                console.error('Error downloading database:', error);
                alert('Error downloading database file: ' + error.message);
            });
    };

    $scope.getRowCount = function() {
        return $scope.rows.length;
    };

    $scope.getColumnCount = function() {
        return $scope.columns.length;
    };

    // Data manipulation functions
    $scope.startEditRow = function(row) {
        console.log('Starting edit for row:', row);
        $scope.editingRow = angular.copy(row);
        console.log('Editing row copy:', $scope.editingRow);
    };

    $scope.cancelEdit = function() {
        $scope.editingRow = null;
    };

    $scope.updateRow = function() {
        if (!$scope.editingRow) return;
        
        const url = $scope.baseUrl + '/database/' + $routeParams.id + '/row/' + $scope.editingRow.row_id;
        console.log('Updating row:', $scope.editingRow);
        console.log('Database ID:', $routeParams.id);
        console.log('Row ID:', $scope.editingRow.row_id);
        console.log('Full URL:', url);
        
        // Use XMLHttpRequest instead of $http
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', url);
        xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.addEventListener('load', function() {
            console.log('XHR response status:', xhr.status);
            console.log('XHR response:', xhr.responseText);
            
            if (xhr.status === 200) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    console.log('Update successful:', response);
                    $scope.editingRow = null;
                    $scope.loadDatabase(); // Reload data
                    
                    // Force digest cycle if needed
                    if (!$scope.$$phase) {
                        $scope.$digest();
                    }
                } catch (e) {
                    console.error('Error parsing response:', e);
                    alert('Error updating row: Invalid response from server');
                }
            } else {
                console.error('Update failed with status:', xhr.status);
                alert('Update failed: Server error');
            }
        });
        
        xhr.addEventListener('error', function() {
            console.error('XHR error occurred');
            alert('Update failed: Network error');
        });
        
        const data = JSON.stringify($scope.editingRow);
        console.log('Sending data:', data);
        xhr.send(data);
    };

    $scope.deleteRow = function(rowId) {
        console.log('Delete function called for row ID:', rowId);
        console.log('Current rows before deletion:', $scope.rows);
        
        if (confirm('Are you sure you want to delete this row?')) {
            const url = $scope.baseUrl + '/database/' + $routeParams.id + '/row/' + rowId;
            console.log('Deleting row:', rowId);
            console.log('DELETE URL:', url);

            // Use XMLHttpRequest instead of $http
            const xhr = new XMLHttpRequest();
            xhr.open('DELETE', url);
            
            xhr.addEventListener('load', function() {
                console.log('XHR response status:', xhr.status);
                console.log('XHR response:', xhr.responseText);
                
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        console.log('Delete row successful:', response);
                        
                        // Remove the row from the frontend immediately
                        console.log('Rows before filter:', $scope.rows);
                        $scope.rows = $scope.rows.filter(row => row.row_id !== rowId);
                        console.log('Rows after filter:', $scope.rows);
                        
                        // Force digest cycle to update the UI immediately
                        console.log('Forcing digest cycle...');
                        if (!$scope.$$phase) {
                            $scope.$digest();
                        }
                        
                        // Also reload data to ensure consistency
                        console.log('Reloading database...');
                        $scope.loadDatabase();
                        
                    } catch (e) {
                        console.error('Error parsing response:', e);
                        alert('Error deleting row: Invalid response from server');
                    }
                } else {
                    console.error('Delete row failed with status:', xhr.status);
                    alert('Delete row failed: Server error');
                }
            });
            
            xhr.addEventListener('error', function() {
                console.error('XHR error occurred');
                alert('Delete row failed: Network error');
            });
            
            xhr.send();
        }
    };

    $scope.addRow = function() {
        if (!$scope.newRow || Object.keys($scope.newRow).length === 0) {
            alert('Please fill in at least one field');
            return;
        }

        const url = $scope.baseUrl + '/database/' + $routeParams.id + '/row';
        console.log('Adding new row:', $scope.newRow);
        console.log('POST URL:', url);

        // Use XMLHttpRequest instead of $http
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.addEventListener('load', function() {
            console.log('XHR response status:', xhr.status);
            console.log('XHR response:', xhr.responseText);
            
            if (xhr.status === 200 || xhr.status === 201) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    console.log('Add row successful:', response);
                    $scope.newRow = {};
                    $scope.showAddRowForm = false;
                    $scope.loadDatabase(); // Reload data
                    
                    // Force digest cycle if needed
                    if (!$scope.$$phase) {
                        $scope.$digest();
                    }
                } catch (e) {
                    console.error('Error parsing response:', e);
                    alert('Error adding row: Invalid response from server');
                }
            } else {
                console.error('Add row failed with status:', xhr.status);
                alert('Add row failed: Server error');
            }
        });
        
        xhr.addEventListener('error', function() {
            console.error('XHR error occurred');
            alert('Add row failed: Network error');
        });
        
        const data = JSON.stringify($scope.newRow);
        console.log('Sending data:', data);
        xhr.send(data);
    };

    // Test function to verify scope is working
    $scope.testScope = function() {
        console.log('Test function called');
        console.log('Current scope variables:');
        console.log('formData.newColumnName:', $scope.formData.newColumnName);
        console.log('showAddColumnForm:', $scope.showAddColumnForm);
        $scope.formData.newColumnName = 'test value';
        console.log('Set formData.newColumnName to test value:', $scope.formData.newColumnName);
    };

    $scope.addColumn = function() {
        console.log('AddColumn function called');
        console.log('formData.newColumnName value:', $scope.formData.newColumnName);
        console.log('formData.newColumnName type:', typeof $scope.formData.newColumnName);
        console.log('formData.newColumnName trimmed:', $scope.formData.newColumnName ? $scope.formData.newColumnName.trim() : 'undefined');
        
        if (!$scope.formData.newColumnName || $scope.formData.newColumnName.trim() === '') {
            alert('Please enter a column name');
            return;
        }

        const url = $scope.baseUrl + '/database/' + $routeParams.id + '/column';
        console.log('Adding new column:', $scope.formData.newColumnName);
        console.log('POST URL:', url);

        // Use XMLHttpRequest instead of $http
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.addEventListener('load', function() {
            console.log('XHR response status:', xhr.status);
            console.log('XHR response:', xhr.responseText);
            
            if (xhr.status === 200 || xhr.status === 201) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    console.log('Add column successful:', response);
                    $scope.formData.newColumnName = '';
                    $scope.showAddColumnForm = false;
                    $scope.loadDatabase(); // Reload data
                    
                    // Force digest cycle if needed
                    if (!$scope.$$phase) {
                        $scope.$digest();
                    }
                } catch (e) {
                    console.error('Error parsing response:', e);
                    alert('Error adding column: Invalid response from server');
                }
            } else {
                console.error('Add column failed with status:', xhr.status);
                alert('Add column failed: Server error');
            }
        });
        
        xhr.addEventListener('error', function() {
            console.error('XHR error occurred');
            alert('Add column failed: Network error');
        });
        
        const data = JSON.stringify({ columnName: $scope.formData.newColumnName });
        console.log('Sending data:', data);
        xhr.send(data);
    };

    $scope.deleteColumn = function(columnName) {
        if (confirm('Are you sure you want to delete the column "' + columnName + '"? This will delete all data in this column.')) {
            const url = $scope.baseUrl + '/database/' + $routeParams.id + '/column/' + columnName;
            console.log('Deleting column:', columnName);
            console.log('DELETE URL:', url);

            // Use XMLHttpRequest instead of $http
            const xhr = new XMLHttpRequest();
            xhr.open('DELETE', url);
            
            xhr.addEventListener('load', function() {
                console.log('XHR response status:', xhr.status);
                console.log('XHR response:', xhr.responseText);
                
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        console.log('Delete column successful:', response);
                        $scope.loadDatabase(); // Reload data
                        
                        // Force digest cycle if needed
                        if (!$scope.$$phase) {
                            $scope.$digest();
                        }
                    } catch (e) {
                        console.error('Error parsing response:', e);
                        alert('Error deleting column: Invalid response from server');
                    }
                } else {
                    console.error('Delete column failed with status:', xhr.status);
                    alert('Delete column failed: Server error');
                }
            });
            
            xhr.addEventListener('error', function() {
                console.error('XHR error occurred');
                alert('Delete column failed: Network error');
            });
            
            xhr.send();
        }
    };

    // Initialize
    $scope.loadDatabase();
    
    // Initialize scope variables to ensure they're available
    $scope.$watch('showAddColumnForm', function(newVal) {
        if (newVal) {
            console.log('Add column form opened, initializing newColumnName');
            $scope.newColumnName = '';
        }
    });
}]);
