// AngularJS Application Module
angular.module('excelApp', ['ngRoute'])

.config(['$routeProvider', '$httpProvider', function($routeProvider, $httpProvider) {
    // Configure routes
    $routeProvider
        .when('/', {
            redirectTo: '/upload'
        })
        .when('/upload', {
            templateUrl: 'views/upload.html',
            controller: 'UploadController'
        })
        .when('/databases', {
            templateUrl: 'views/databases.html',
            controller: 'DatabaseController'
        })
        .when('/database/:id', {
            templateUrl: 'views/database-view.html',
            controller: 'DatabaseViewController'
        })
        .otherwise({
            redirectTo: '/upload'
        });

    // Configure HTTP headers for CORS
    $httpProvider.defaults.headers.common['Content-Type'] = 'application/json';
    $httpProvider.defaults.headers.post['Content-Type'] = undefined;
    $httpProvider.defaults.headers.put['Content-Type'] = undefined;
    $httpProvider.defaults.headers.patch['Content-Type'] = undefined;
}])

.run(['$rootScope', function($rootScope) {
    // Use relative URL to work with both localhost and proxy
    $rootScope.baseUrl = '/api';
    
    // Global error handler
    $rootScope.$on('$routeChangeError', function(event, current, previous, rejection) {
        console.error('Route change error:', rejection);
    });
}]);
