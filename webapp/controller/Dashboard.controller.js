sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel"
], function (Controller, MessageToast, JSONModel) {
    "use strict";

    return Controller.extend("quality.controller.Dashboard", {

        onInit: function () {
            // Initialize dashboard model for tile counts
            var oDashboardModel = new JSONModel({
                inspectionCount: 0,
                pendingCount: 0,
                decisionCount: 0
            });
            this.getView().setModel(oDashboardModel, "dashboard");

            // Load counts when view is displayed
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteDashboard").attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            // Check if user is logged in
            var oSessionModel = this.getOwnerComponent().getModel("session");
            if (!oSessionModel || !oSessionModel.getProperty("/loggedIn")) {
                // Redirect to login if not authenticated
                this.getOwnerComponent().getRouter().navTo("RouteLogin");
                return;
            }

            // Load inspection lot counts
            this._loadCounts();
        },

        _loadCounts: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oDashboardModel = this.getView().getModel("dashboard");

            // Read inspection lots to calculate counts
            oModel.read("/Z_QP_INSPECTION_789", {
                success: function (oData) {
                    if (oData.results) {
                        var aLots = oData.results;
                        var iTotalCount = aLots.length;
                        var iPendingCount = 0;
                        var iDecisionCount = 0;

                        aLots.forEach(function (oLot) {
                            if (!oLot.UsageDecisionCode || oLot.UsageDecisionCode === "" || oLot.UsageDecisionCode === "PENDING") {
                                iPendingCount++;
                            } else {
                                iDecisionCount++;
                            }
                        });

                        oDashboardModel.setProperty("/inspectionCount", iTotalCount);
                        oDashboardModel.setProperty("/pendingCount", iPendingCount);
                        oDashboardModel.setProperty("/decisionCount", iDecisionCount);
                    }
                },
                error: function (oError) {
                    console.error("Error loading inspection counts:", oError);
                }
            });
        },

        onInspectionLotsPress: function () {
            this.getOwnerComponent().getRouter().navTo("RouteInspectionList");
        },

        onResultRecordingPress: function () {
            this.getOwnerComponent().getRouter().navTo("RouteResultRecordingList");
        },

        onUsageDecisionPress: function () {
            this.getOwnerComponent().getRouter().navTo("RouteUsageDecisionList");
        },

        onLogout: function () {
            // Clear session
            var oSessionModel = this.getOwnerComponent().getModel("session");
            if (oSessionModel) {
                oSessionModel.setProperty("/loggedIn", false);
                oSessionModel.setProperty("/username", "");
            }

            MessageToast.show("Logged out successfully");
            this.getOwnerComponent().getRouter().navTo("RouteLogin");
        }
    });
});
