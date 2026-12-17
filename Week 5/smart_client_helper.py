import base64
import hashlib
import json
import os


def generate_pkce_pair():
  """Generates a PKCE code verifier and S256 code challenge

  used during the authorization code workflow.
  """
  # Generate a random 32-byte code verifier
  code_verifier = (
      base64.urlsafe_b64encode(os.urandom(32)).decode("utf-8").rstrip("=")
  )
  # Create SHA-256 hash of the verifier
  hashed = hashlib.sha256(code_verifier.encode("utf-8")).digest()
  # Base64url encode the hash to create the challenge
  code_challenge = (
      base64.urlsafe_b64encode(hashed).decode("utf-8").rstrip("=")
  )
  return code_verifier, code_challenge


def parse_scope(scope_str):
  """Breaks down a SMART scope string into its constituent context,

  resource, and permission parts (e.g., patient/Observation.rs).
  """
  parts = scope_str.split("/")
  if len(parts) == 2:
    context, resource_action = parts
    resource, action = (
        resource_action.split(".")
        if "." in resource_action
        else (resource_action, "")
    )
    return {
        "scope": scope_str,
        "context": context,
        "resource": resource,
        "permissions": action,
    }
  else:
    return {"scope": scope_str, "type": "identity_or_launch_context"}


def load_discovery_document(filepath):
  """Loads and parses the SMART discovery JSON configuration."""
  with open(filepath, "r") as f:
    return json.load(f)


if __name__ == "__main__":
  # 1. Load mock discovery document (Task 2)
  discovery_path = os.path.join(
      os.path.dirname(__file__), "smart_discovery.json"
  )
  if os.path.exists(discovery_path):
    config = load_discovery_document(discovery_path)
    print("=== SMART Discovery Configuration Loaded ===")
    print(f"FHIR Base URL: {config['fhir_endpoint']}")
    print(f"Authorization Endpoint: {config['authorization_endpoint']}")
    print(f"Token Endpoint: {config['token_endpoint']}")
    print(
        "Supported PKCE Methods:"
        f" {config['code_challenge_methods_supported']}"
    )

  # 2. Demonstrate PKCE generation for OAuth 2.0
  print("\n=== PKCE Security Pair Generation ===")
  verifier, challenge = generate_pkce_pair()
  print(f"Code Verifier (sent to token endpoint):  {verifier}")
  print(f"Code Challenge (sent with auth request): {challenge}")

  # 3. Demonstrate SMART Scope parsing (Task 3)
  print("\n=== SMART Scope Breakdown Analysis ===")
  sample_scopes = [
      "patient/Observation.rs",
      "patient/Patient.rs",
      "launch/patient",
      "openid",
  ]
  for s in sample_scopes:
    parsed = parse_scope(s)
    print(json.dumps(parsed, indent=2))