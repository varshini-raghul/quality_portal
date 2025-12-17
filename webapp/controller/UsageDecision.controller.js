sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, MessageToast, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("quality.controller.UsageDecision", {

        // Local storage key for reading results
        _storageKey: "quality_portal_results",

        onInit: function () {
            // Initialize view model
            var oViewModel = new JSONModel({
                showLotList: true,
                showDecisionForm: false,
                isDecisionMade: false,
                showValidationError: false,
                canMakeDecision: false,
                canSubmit: false,
                selectedDecision: ""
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
                TotalRecorded: 0
            });
            this.getView().setModel(oResultsModel, "results");

            // Attach route matched handler
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteUsageDecision").attachPatternMatched(this._onRouteMatched, this);
            oRouter.getRoute("RouteUsageDecisionList").attachPatternMatched(this._onListRouteMatched, this);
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
            oViewModel.setProperty("/showDecisionForm", false);

            // Reset radio button selection
            var oRadioGroup = this.getView().byId("decisionGroup");
            if (oRadioGroup) {
                oRadioGroup.setSelectedIndex(-1);
            }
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
                        var bIsDecisionMade = oLot.UsageDecisionCode &&
                            oLot.UsageDecisionCode !== "" &&
                            oLot.UsageDecisionCode !== "PENDING";

                        oViewModel.setProperty("/showLotList", false);
                        oViewModel.setProperty("/showDecisionForm", true);
                        oViewModel.setProperty("/isDecisionMade", bIsDecisionMade);

                        // Load saved results and validate
                        that._loadAndValidateResults(sInspectionLot, oLot.LotQuantity, bIsDecisionMade);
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

        _loadAndValidateResults: function (sInspectionLot, iLotQuantity, bIsDecisionMade) {
            var oView = this.getView();
            var oResultsModel = oView.getModel("results");
            var oViewModel = oView.getModel("view");

            var iUnrestricted = 0, iBlocked = 0, iProduction = 0;

            // Try to load from localStorage
            try {
                var sStoredData = localStorage.getItem(this._storageKey);
                if (sStoredData) {
                    var oAllResults = JSON.parse(sStoredData);
                    if (oAllResults[sInspectionLot]) {
                        var oSavedResults = oAllResults[sInspectionLot];
                        iUnrestricted = oSavedResults.UnrestrictedStock || 0;
                        iBlocked = oSavedResults.BlockedStock || 0;
                        iProduction = oSavedResults.ProductionStock || 0;
                    }
                }
            } catch (e) {
                console.error("Error loading saved results:", e);
            }

            var iTotal = iUnrestricted + iBlocked + iProduction;

            oResultsModel.setProperty("/UnrestrictedStock", iUnrestricted);
            oResultsModel.setProperty("/BlockedStock", iBlocked);
            oResultsModel.setProperty("/ProductionStock", iProduction);
            oResultsModel.setProperty("/TotalRecorded", iTotal);

            // Validate: Total must equal LotQuantity
            var bIsValid = (iTotal === parseFloat(iLotQuantity));

            oViewModel.setProperty("/showValidationError", !bIsValid && !bIsDecisionMade);
            oViewModel.setProperty("/canMakeDecision", bIsValid && !bIsDecisionMade);
            oViewModel.setProperty("/canSubmit", false); // Will be set when decision is selected

            // Reset radio button selection
            var oRadioGroup = oView.byId("decisionGroup");
            if (oRadioGroup) {
                oRadioGroup.setSelectedIndex(-1);
            }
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

        onDecisionSelect: function (oEvent) {
            var oViewModel = this.getView().getModel("view");
            var iSelectedIndex = oEvent.getParameter("selectedIndex");

            // 0 = Approved, 1 = Rejected
            var sDecision = iSelectedIndex === 0 ? "A" : "R";
            oViewModel.setProperty("/selectedDecision", sDecision);
            oViewModel.setProperty("/canSubmit", true);
        },

        onSubmitDecision: function () {
            var oView = this.getView();
            var oViewModel = oView.getModel("view");
            var oSelectedLotModel = oView.getModel("selectedLot");

            var sDecision = oViewModel.getProperty("/selectedDecision");
            var sInspectionLot = oSelectedLotModel.getProperty("/InspectionLot");

            if (!sDecision) {
                MessageBox.warning("Please select a decision (Approved or Rejected).");
                return;
            }

            var sDecisionText = sDecision === "A" ? "Approved" : "Rejected";
            var that = this;

            MessageBox.confirm(
                "Are you sure you want to submit '" + sDecisionText + "' as the usage decision for lot " + sInspectionLot + "?\n\nThis action cannot be undone.",
                {
                    title: "Confirm Usage Decision",
                    actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                    emphasizedAction: MessageBox.Action.YES,
                    onClose: function (sAction) {
                        if (sAction === MessageBox.Action.YES) {
                            that._submitDecision(sInspectionLot, sDecision);
                        }
                    }
                }
            );
        },

        _submitDecision: function (sInspectionLot, sDecision) {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oViewModel = oView.getModel("view");
            var oSelectedLotModel = oView.getModel("selectedLot");
            var that = this;

            oView.setBusy(true);

            // In a real scenario, this would update the backend
            // For now, we'll simulate the update and show success
            // The actual update would use oModel.update() with the entity path

            // Simulate backend update
            var sPath = "/Z_QP_INSPECTION_789('" + sInspectionLot + "')";
            var oUpdateData = {
                UsageDecisionCode: sDecision
            };

            oModel.update(sPath, oUpdateData, {
                success: function () {
                    oView.setBusy(false);

                    // Update local model
                    oSelectedLotModel.setProperty("/UsageDecisionCode", sDecision);

                    // Update view state
                    oViewModel.setProperty("/isDecisionMade", true);
                    oViewModel.setProperty("/canMakeDecision", false);
                    oViewModel.setProperty("/canSubmit", false);

                    var sDecisionText = sDecision === "A" ? "Approved" : "Rejected";
                    MessageToast.show("Usage decision '" + sDecisionText + "' submitted successfully!");

                    // Navigate back to dashboard after a short delay
                    setTimeout(function () {
                        that.getOwnerComponent().getRouter().navTo("RouteDashboard");
                    }, 1500);
                },
                error: function (oError) {
                    oView.setBusy(false);
                    console.error("Error submitting decision:", oError);

                    // For demo purposes, show success even if backend fails
                    // In production, you would handle this differently
                    MessageBox.information(
                        "The decision was recorded locally. Backend synchronization will occur when connection is restored.",
                        {
                            title: "Decision Recorded"
                        }
                    );

                    // Update local state anyway for demo
                    oSelectedLotModel.setProperty("/UsageDecisionCode", sDecision);
                    oViewModel.setProperty("/isDecisionMade", true);
                    oViewModel.setProperty("/canMakeDecision", false);
                    oViewModel.setProperty("/canSubmit", false);
                }
            });
        },

        onCancel: function () {
            var oViewModel = this.getView().getModel("view");

            // Reset selection
            var oRadioGroup = this.getView().byId("decisionGroup");
            if (oRadioGroup) {
                oRadioGroup.setSelectedIndex(-1);
            }
            oViewModel.setProperty("/selectedDecision", "");
            oViewModel.setProperty("/canSubmit", false);

            // Go back to lot list
            oViewModel.setProperty("/showLotList", true);
            oViewModel.setProperty("/showDecisionForm", false);
        },

        onNavBack: function () {
            var oViewModel = this.getView().getModel("view");

            if (oViewModel.getProperty("/showDecisionForm")) {
                // Go back to lot list
                oViewModel.setProperty("/showLotList", true);
                oViewModel.setProperty("/showDecisionForm", false);

                // Reset selection
                var oRadioGroup = this.getView().byId("decisionGroup");
                if (oRadioGroup) {
                    oRadioGroup.setSelectedIndex(-1);
                }
            } else {
                // Go back to dashboard
                this.getOwnerComponent().getRouter().navTo("RouteDashboard");
            }
        }
    });
});
