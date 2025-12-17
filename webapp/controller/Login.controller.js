sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/odata/v2/ODataModel"
], function (Controller, MessageBox, MessageToast, ODataModel) {
    "use strict";

    return Controller.extend("quality.controller.Login", {
        
        onInit: function () {
            // Clear any previous session data
            this._clearInputs();
        },

        onLogin: function () {
            var oView = this.getView();
            var sUsername = oView.byId("usernameInput").getValue().trim();
            var sPassword = oView.byId("passwordInput").getValue().trim();

            // Validate inputs
            if (!sUsername || !sPassword) {
                MessageBox.warning("Please enter both username and password.");
                return;
            }

            // Show busy indicator
            oView.setBusy(true);

            // Get login model
            var oLoginModel = this.getOwnerComponent().getModel("login");
            
            // Build filter for login validation
            var sFilter = "username eq '" + sUsername + "' and password eq '" + sPassword + "'";
            
            // Read from login CDS service
            oLoginModel.read("/ZCL_QP_789", {
                filters: [],
                urlParameters: {
                    "$filter": sFilter
                },
                success: function (oData) {
                    oView.setBusy(false);
                    
                    if (oData.results && oData.results.length > 0) {
                        var oUser = oData.results[0];
                        
                        if (oUser.login_status === "Success") {
                            // Store user info in session
                            var oSessionModel = new sap.ui.model.json.JSONModel({
                                username: sUsername,
                                loggedIn: true
                            });
                            this.getOwnerComponent().setModel(oSessionModel, "session");
                            
                            // Navigate to Dashboard
                            MessageToast.show("Login successful!");
                            this.getOwnerComponent().getRouter().navTo("RouteDashboard");
                        } else {
                            MessageBox.warning("Invalid Credentials", {
                                title: "Login Failed"
                            });
                        }
                    } else {
                        MessageBox.warning("Invalid Credentials", {
                            title: "Login Failed"
                        });
                    }
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    console.error("Login error:", oError);
                    MessageBox.error("Unable to connect to server. Please try again later.", {
                        title: "Connection Error"
                    });
                }.bind(this)
            });
        },

        _clearInputs: function () {
            var oView = this.getView();
            if (oView.byId("usernameInput")) {
                oView.byId("usernameInput").setValue("");
            }
            if (oView.byId("passwordInput")) {
                oView.byId("passwordInput").setValue("");
            }
        }
    });
});