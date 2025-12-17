sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, MessageToast, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("quality.controller.ResultRecording", {

        // Local storage key for saving results
        _storageKey: "quality_portal_results",

        onInit: function () {
            // Initialize view model
            var oViewModel = new JSONModel({
                showLotList: true,
                showResultForm: false,
                isEditable: false
            });
            this.getView().setModel(oViewModel, "view");

            // Initialize selected lot model
            var oSelectedLotModel = new JSONModel({});
            this.getView().setModel(oSelectedLotModel, "selectedLot");

            // Initialize results model
            var oResultsModel = new JSONModel({
                UnrestrictedStock: 0,
                BlockedStock: 0,
                ProductionStock: 0,
                TotalRecorded: 0,
                Remaining: 0
            });
            this.getView().setModel(oResultsModel, "results");

            // Attach route matched handler
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteResultRecording").attachPatternMatched(this._onRouteMatched, this);
            oRouter.getRoute("RouteResultRecordingList").attachPatternMatched(this._onListRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            // Check if user is logged in
            var oSessionModel = this.getOwnerComponent().getModel("session");
            if (!oSessionModel || !oSessionModel.getProperty("/loggedIn")) {
                this.getOwnerComponent().getRouter().navTo("RouteLogin");
                return;
            }

            var sInspectionLot = oEvent.getParameter("arguments").inspectionLot;
            if (sInspectionLot) {
                this._loadLotDetails(sInspectionLot);
            }
        },

        _onListRouteMatched: function () {
            // Check if user is logged in
            var oSessionModel = this.getOwnerComponent().getModel("session");
            if (!oSessionModel || !oSessionModel.getProperty("/loggedIn")) {
                this.getOwnerComponent().getRouter().navTo("RouteLogin");
                return;
            }

            // Reset view to show lot list
            var oViewModel = this.getView().getModel("view");
            oViewModel.setProperty("/showLotList", true);
            oViewModel.setProperty("/showResultForm", false);
        },

        _loadLotDetails: function (sInspectionLot) {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oViewModel = oView.getModel("view");
            var oSelectedLotModel = oView.getModel("selectedLot");
            var that = this;

            oView.setBusy(true);

            // Read the specific inspection lot
            oModel.read("/Z_QP_INSPECTION_789", {
                filters: [new Filter("InspectionLot", FilterOperator.EQ, sInspectionLot)],
                success: function (oData) {
                    oView.setBusy(false);

                    if (oData.results && oData.results.length > 0) {
                        var oLot = oData.results[0];
                        oSelectedLotModel.setData(oLot);

                        // Check if decision is already made
                        var bIsEditable = !oLot.UsageDecisionCode ||
                            oLot.UsageDecisionCode === "" ||
                            oLot.UsageDecisionCode === "PENDING";

                        oViewModel.setProperty("/showLotList", false);
                        oViewModel.setProperty("/showResultForm", true);
                        oViewModel.setProperty("/isEditable", bIsEditable);

                        // Load saved results if any
                        that._loadSavedResults(sInspectionLot, oLot.LotQuantity);
                    } else {
                        MessageBox.error("Inspection lot not found.");
                    }
                },
                error: function (oError) {
                    oView.setBusy(false);
                    console.error("Error loading lot details:", oError);
                    MessageBox.error("Error loading lot details. Please try again.");
                }
            });
        },

        _loadSavedResults: function (sInspectionLot, iLotQuantity) {
            var oResultsModel = this.getView().getModel("results");

            // Try to load from localStorage
            try {
                var sStoredData = localStorage.getItem(this._storageKey);
                if (sStoredData) {
                    var oAllResults = JSON.parse(sStoredData);
                    if (oAllResults[sInspectionLot]) {
                        var oSavedResults = oAllResults[sInspectionLot];
                        oResultsModel.setProperty("/UnrestrictedStock", oSavedResults.UnrestrictedStock || 0);
                        oResultsModel.setProperty("/BlockedStock", oSavedResults.BlockedStock || 0);
                        oResultsModel.setProperty("/ProductionStock", oSavedResults.ProductionStock || 0);
                        this._calculateTotals(iLotQuantity);
                        return;
                    }
                }
            } catch (e) {
                console.error("Error loading saved results:", e);
            }

            // Reset to defaults if no saved data
            oResultsModel.setProperty("/UnrestrictedStock", 0);
            oResultsModel.setProperty("/BlockedStock", 0);
            oResultsModel.setProperty("/ProductionStock", 0);
            this._calculateTotals(iLotQuantity);
        },

        _calculateTotals: function (iLotQuantity) {
            var oResultsModel = this.getView().getModel("results");

            var iUnrestricted = parseFloat(oResultsModel.getProperty("/UnrestrictedStock")) || 0;
            var iBlocked = parseFloat(oResultsModel.getProperty("/BlockedStock")) || 0;
            var iProduction = parseFloat(oResultsModel.getProperty("/ProductionStock")) || 0;

            var iTotal = iUnrestricted + iBlocked + iProduction;
            var iRemaining = iLotQuantity - iTotal;

            oResultsModel.setProperty("/TotalRecorded", iTotal);
            oResultsModel.setProperty("/Remaining", iRemaining);
        },

        onLotSelect: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("listItem");
            if (oSelectedItem) {
                var oContext = oSelectedItem.getBindingContext();
                var sInspectionLot = oContext.getProperty("InspectionLot");
                this._loadLotDetails(sInspectionLot);
            }
        },

        onSearchLot: function (oEvent) {
            var sQuery = oEvent.getParameter("query");
            var oList = this.getView().byId("lotList");
            var oBinding = oList.getBinding("items");

            var aFilters = [];
            if (sQuery) {
                aFilters = [
                    new Filter({
                        filters: [
                            new Filter("InspectionLot", FilterOperator.Contains, sQuery),
                            new Filter("MaterialDesc", FilterOperator.Contains, sQuery)
                        ],
                        and: false
                    })
                ];
            }

            oBinding.filter(aFilters);
        },

        onQuantityChange: function () {
            var oSelectedLotModel = this.getView().getModel("selectedLot");
            var iLotQuantity = parseFloat(oSelectedLotModel.getProperty("/LotQuantity")) || 0;
            this._calculateTotals(iLotQuantity);
        },

        onClear: function () {
            var oResultsModel = this.getView().getModel("results");
            oResultsModel.setProperty("/UnrestrictedStock", 0);
            oResultsModel.setProperty("/BlockedStock", 0);
            oResultsModel.setProperty("/ProductionStock", 0);

            var oSelectedLotModel = this.getView().getModel("selectedLot");
            var iLotQuantity = parseFloat(oSelectedLotModel.getProperty("/LotQuantity")) || 0;
            this._calculateTotals(iLotQuantity);

            MessageToast.show("Results cleared");
        },

        onSave: function () {
            var oView = this.getView();
            var oResultsModel = oView.getModel("results");
            var oSelectedLotModel = oView.getModel("selectedLot");

            var sInspectionLot = oSelectedLotModel.getProperty("/InspectionLot");
            var oResults = {
                UnrestrictedStock: parseFloat(oResultsModel.getProperty("/UnrestrictedStock")) || 0,
                BlockedStock: parseFloat(oResultsModel.getProperty("/BlockedStock")) || 0,
                ProductionStock: parseFloat(oResultsModel.getProperty("/ProductionStock")) || 0,
                SavedAt: new Date().toISOString()
            };

            // Save to localStorage (simulating partial save that persists across sessions)
            try {
                var sStoredData = localStorage.getItem(this._storageKey);
                var oAllResults = sStoredData ? JSON.parse(sStoredData) : {};
                oAllResults[sInspectionLot] = oResults;
                localStorage.setItem(this._storageKey, JSON.stringify(oAllResults));

                MessageToast.show("Results saved successfully");
            } catch (e) {
                console.error("Error saving results:", e);
                MessageBox.error("Error saving results. Please try again.");
            }
        },

        onNavBack: function () {
            var oViewModel = this.getView().getModel("view");

            if (oViewModel.getProperty("/showResultForm")) {
                // Go back to lot list
                oViewModel.setProperty("/showLotList", true);
                oViewModel.setProperty("/showResultForm", false);
            } else {
                // Go back to dashboard
                this.getOwnerComponent().getRouter().navTo("RouteDashboard");
            }
        }
    });
});
